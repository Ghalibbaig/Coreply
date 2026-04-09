import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatbotConfig, TranscriptEntry } from '../types';
import { supabase } from '../lib/supabase';
import { decode, decodeAudioData } from '../utils/audioUtils';

const OUTPUT_SAMPLE_RATE = 24000;

/** Derive the WebSocket URL for the realtime voice server */
function getVoiceWsUrl(): string {
  if (typeof window === 'undefined') return '';
  const loc = window.location;
  // In production (coreply.my), use the /ws/voice path via Nginx proxy
  if (loc.hostname === 'localhost' || loc.hostname === '127.0.0.1') {
    return 'ws://localhost:3002/ws/voice';
  }
  const proto = loc.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${loc.host}/ws/voice`;
}

interface LiveChatOptions {
  workspaceId?: string;
  agentId?: string;
}

/**
 * Realtime voice chat hook using WebSocket connection to the Coreply voice server.
 * Streams PCM 16kHz audio from mic → WebSocket → Gemini Live API → WebSocket → speaker.
 * No SpeechRecognition dependency. Works cross-browser.
 */
export function useLiveChat(
  config: ChatbotConfig,
  onMessage?: (role: 'user' | 'assistant', text: string) => void,
  initialHistory: TranscriptEntry[] = [],
  _tools: any[] = [],
  _onToolCall?: (toolCalls: any[]) => Promise<any[]>,
  options: LiveChatOptions = {}
) {
  const [connectionState, setConnectionState] = useState<'idle' | 'connecting' | 'active' | 'error' | 'ended'>('idle');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [isAssistantSpeaking, setIsAssistantSpeaking] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [audioVisualizerData] = useState<Uint8Array | null>(null);
  const [wasInterrupted, setWasInterrupted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [callDuration, setCallDuration] = useState(0);

  // Refs for audio resources
  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const micStartupTimerRef = useRef<number | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const durationTimerRef = useRef<number | null>(null);
  const connectionStateRef = useRef(connectionState);
  const micCaptureStartedRef = useRef(false);
  const sessionReadyRef = useRef(false);
  const transcriptRef = useRef<TranscriptEntry[]>([]);

  // Audio playback queue for streaming chunks
  const audioQueueRef = useRef<AudioBufferSourceNode[]>([]);
  const nextPlayTimeRef = useRef(0);

  useEffect(() => {
    connectionStateRef.current = connectionState;
  }, [connectionState]);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  const appendTranscript = useCallback((entry: TranscriptEntry) => {
    setTranscript((prev) => {
      const next = [...prev, entry];
      transcriptRef.current = next;
      return next;
    });
  }, []);

  /** Base64-encode a raw PCM Int16 ArrayBuffer for WebSocket transport */
  const pcmToBase64 = useCallback((buffer: ArrayBuffer): string => {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }, []);

  /** Downsample Float32 PCM to 16kHz Int16 PCM for WebSocket transport */
  const downsampleToInt16Pcm = useCallback((input: Float32Array, inputRate: number): ArrayBuffer | null => {
    if (!input.length) return null;

    if (inputRate <= 16000) {
      const direct = new Int16Array(input.length);
      for (let i = 0; i < input.length; i++) {
        const sample = Math.max(-1, Math.min(1, input[i]));
        direct[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      }
      return direct.buffer;
    }

    const sampleCount = Math.max(1, Math.floor(input.length * 16000 / inputRate));
    const output = new Int16Array(sampleCount);
    const ratio = inputRate / 16000;

    for (let i = 0; i < sampleCount; i++) {
      const position = i * ratio;
      const leftIndex = Math.floor(position);
      const rightIndex = Math.min(leftIndex + 1, input.length - 1);
      const frac = position - leftIndex;
      const interpolated = input[leftIndex] + frac * (input[rightIndex] - input[leftIndex]);
      const clamped = Math.max(-1, Math.min(1, interpolated));
      output[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }

    return output.buffer;
  }, []);

  /** Stop all queued audio playback (for interruption support) */
  const clearAudioQueue = useCallback(() => {
    for (const source of audioQueueRef.current) {
      try { source.stop(); } catch { /* already stopped */ }
    }
    audioQueueRef.current = [];
    nextPlayTimeRef.current = 0;
    setIsAssistantSpeaking(false);
  }, []);

  /** Queue a base64 PCM audio chunk for gapless playback */
  const queueAudioChunk = useCallback(async (base64Audio: string) => {
    if (!base64Audio) return;

    if (!outputAudioContextRef.current || outputAudioContextRef.current.state === 'closed') {
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: OUTPUT_SAMPLE_RATE,
      });
    }
    const ctx = outputAudioContextRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const audioBytes = decode(base64Audio);
    const audioBuffer = await decodeAudioData(audioBytes, ctx, OUTPUT_SAMPLE_RATE, 1);
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    setIsAssistantSpeaking(true);

    // Schedule gapless playback
    const now = ctx.currentTime;
    const startTime = Math.max(now, nextPlayTimeRef.current);
    source.start(startTime);
    nextPlayTimeRef.current = startTime + audioBuffer.duration;

    audioQueueRef.current.push(source);
    source.onended = () => {
      audioQueueRef.current = audioQueueRef.current.filter(s => s !== source);
      if (audioQueueRef.current.length === 0) {
        setIsAssistantSpeaking(false);
      }
    };
  }, []);

  const clearTimers = useCallback(() => {
    if (durationTimerRef.current) {
      window.clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
  }, []);

  /** Tear down mic capture (AudioWorklet + MediaStream) */
  const stopMicCapture = useCallback(() => {
    if (micStartupTimerRef.current) {
      window.clearTimeout(micStartupTimerRef.current);
      micStartupTimerRef.current = null;
    }
    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current.onaudioprocess = null;
      scriptProcessorRef.current = null;
    }
    if (workletNodeRef.current) {
      workletNodeRef.current.disconnect();
      workletNodeRef.current = null;
    }
    if (inputSourceRef.current) {
      inputSourceRef.current.disconnect();
      inputSourceRef.current = null;
    }
    if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
      void inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => t.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const stopChat = useCallback(() => {
    clearTimers();
    micCaptureStartedRef.current = false;
    sessionReadyRef.current = false;

    // Send stop message before closing WebSocket
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try { ws.send(JSON.stringify({ type: 'stop' })); } catch { /* ignore */ }
      ws.close();
    }
    wsRef.current = null;

    stopMicCapture();
    clearAudioQueue();

    if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
      void outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }

    setIsAssistantSpeaking(false);
    setConnectionState('ended');
  }, [clearTimers, stopMicCapture, clearAudioQueue]);

  const resetConnection = useCallback(() => {
    setError(null);
    setTranscript([]);
    transcriptRef.current = [];
    setCallDuration(0);
    setConnectionState('idle');
    setIsAssistantSpeaking(false);
    setWasInterrupted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = !next;
        });
      }
      return next;
    });
  }, []);

  /** Fallback PCM capture path for browsers where AudioWorklet stays silent */
  const startScriptProcessorFallback = useCallback((ctx: AudioContext, source: MediaStreamAudioSourceNode, ws: WebSocket) => {
    if (scriptProcessorRef.current) return;

    console.warn('[Voice] Falling back to ScriptProcessor capture');
    const processor = ctx.createScriptProcessor(4096, 1, 1);
    scriptProcessorRef.current = processor;

    let fallbackChunkCount = 0;
    processor.onaudioprocess = (event: AudioProcessingEvent) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      if (!sessionReadyRef.current) return;

      const channelData = event.inputBuffer.getChannelData(0);
      const pcmBuffer = downsampleToInt16Pcm(channelData, ctx.sampleRate);
      if (!pcmBuffer) return;

      fallbackChunkCount++;
      const base64 = pcmToBase64(pcmBuffer);
      if (fallbackChunkCount <= 5 || fallbackChunkCount % 50 === 0) {
        console.log(`[Voice] Sending fallback audio chunk #${fallbackChunkCount} (${base64.length} base64 chars)`);
      }

      ws.send(JSON.stringify({ type: 'audio', data: base64 }));
    };

    source.connect(processor);
    processor.connect(ctx.destination);
  }, [downsampleToInt16Pcm, pcmToBase64]);

  /** Set up AudioWorklet for PCM capture (downsampled to 16kHz) and stream to WebSocket */
  const startMicCapture = useCallback(async (ws: WebSocket) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    mediaStreamRef.current = stream;

    // Apply current mute state
    stream.getAudioTracks().forEach(t => { t.enabled = !isMuted; });

    // Use native sample rate — the AudioWorklet will downsample to 16kHz
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    inputAudioContextRef.current = ctx;
    console.log('[Voice] AudioContext created at', ctx.sampleRate, 'Hz — worklet will downsample to 16kHz');

    ctx.onstatechange = () => {
      console.log('[Voice] AudioContext state:', ctx.state);
    };

    if (ctx.state === 'suspended') {
      await ctx.resume();
      console.log('[Voice] AudioContext resumed to state:', ctx.state);
    }

    await ctx.audioWorklet.addModule('/audio-worklet-processor.js');

    const source = ctx.createMediaStreamSource(stream);
    inputSourceRef.current = source;
    const worklet = new AudioWorkletNode(ctx, 'pcm-capture-processor', {
      processorOptions: { sampleRate: ctx.sampleRate },
    });
    workletNodeRef.current = worklet;

    let chunkCount = 0;
    let fallbackActive = false;

    worklet.onprocessorerror = () => {
      console.error('[Voice] AudioWorklet processor error');
      if (!fallbackActive) {
        fallbackActive = true;
        try { worklet.disconnect(); } catch { /* ignore */ }
        startScriptProcessorFallback(ctx, source, ws);
      }
    };

    worklet.port.onmessage = (e: MessageEvent) => {
      if (fallbackActive) return;
      if (ws.readyState !== WebSocket.OPEN) return;
      if (!sessionReadyRef.current) return;
      chunkCount++;
      if (micStartupTimerRef.current) {
        window.clearTimeout(micStartupTimerRef.current);
        micStartupTimerRef.current = null;
      }
      const base64 = pcmToBase64(e.data.pcm);
      if (chunkCount <= 5 || chunkCount % 50 === 0) {
        console.log(`[Voice] Sending audio chunk #${chunkCount} (${base64.length} base64 chars)`);
      }
      ws.send(JSON.stringify({ type: 'audio', data: base64 }));
    };

    micStartupTimerRef.current = window.setTimeout(() => {
      if (chunkCount > 0 || fallbackActive || ws.readyState !== WebSocket.OPEN) return;
      console.warn('[Voice] AudioWorklet produced no chunks after 1500ms');
      fallbackActive = true;
      try { worklet.disconnect(); } catch { /* ignore */ }
      startScriptProcessorFallback(ctx, source, ws);
    }, 1500);

    source.connect(worklet);
    // Connect to destination to keep the worklet processing alive in all browsers
    worklet.connect(ctx.destination);
  }, [pcmToBase64, isMuted, startScriptProcessorFallback]);

  const ensureMicCaptureStarted = useCallback((ws: WebSocket) => {
    if (micCaptureStartedRef.current) {
      return;
    }

    micCaptureStartedRef.current = true;
    startMicCapture(ws).then(() => {
      console.log('[Voice] Mic capture started successfully');
    }).catch(err => {
      micCaptureStartedRef.current = false;
      console.error('[Voice] Mic capture failed:', err);
      setError(new Error('Microphone access denied or unavailable.'));
      setConnectionState('error');
    });
  }, [startMicCapture]);

  const startChat = useCallback(async () => {
    if (connectionState !== 'idle' && connectionState !== 'error' && connectionState !== 'ended') {
      return;
    }

    setError(null);
    setConnectionState('connecting');
    setWasInterrupted(false);
    micCaptureStartedRef.current = false;
    sessionReadyRef.current = false;

    try {
      const wsUrl = getVoiceWsUrl();
      console.log('[Voice] Connecting to', wsUrl);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        void (async () => {
          try {
            console.log('[Voice] WebSocket connected, sending start message');
            const systemInstruction = config.systemPrompt ||
              `You are ${config.assistantName || 'a helpful assistant'}. ${config.welcomeMessage || ''}`;
            const { data: { session } } = await supabase.auth.getSession();
            const auth = session?.access_token && options.workspaceId && options.agentId
              ? {
                  mode: 'authenticated' as const,
                  accessToken: session.access_token,
                  workspaceId: options.workspaceId,
                  agentId: options.agentId,
                }
              : options.workspaceId && options.agentId
                ? {
                    mode: 'public' as const,
                    workspaceId: options.workspaceId,
                    agentId: options.agentId,
                  }
                : null;

            if (!auth) {
              throw new Error('Voice chat requires workspace and agent context.');
            }

            ws.send(JSON.stringify({
              type: 'start',
              config: {
                voiceName: config.voice || 'Kore',
                systemInstruction,
              },
              auth,
            }));
          } catch (err: any) {
            console.error('[Voice] Failed to prepare voice session:', err);
            setError(new Error(err?.message || 'Voice session could not be initialized.'));
            setConnectionState('error');
            ws.close();
          }
        })();
      };

      ws.onmessage = (event: MessageEvent) => {
        let msg: any;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        switch (msg.type) {
          case 'connected':
            console.log('[Voice] Server acknowledged, sessionId:', msg.sessionId);
            ensureMicCaptureStarted(ws);
            break;

          case 'setup_complete':
            console.log('[Voice] Gemini Live session ready');
            sessionReadyRef.current = true;
            // Gemini Live session is ready — start mic capture & timer
            setConnectionState('active');
            setCallDuration(0);
            clearTimers();
            durationTimerRef.current = window.setInterval(() => {
              setCallDuration(prev => prev + 1);
            }, 1000);

            // Seed transcript with greeting + history
            const greeting = (config.welcomeMessage || `Hello, this is ${config.assistantName || 'your assistant'}.`).trim();
            const transcriptBase = transcriptRef.current.length > 0 ? transcriptRef.current : initialHistory;
            const transcriptSeed: TranscriptEntry[] = [...transcriptBase];
            const hasGreeting = greeting
              ? transcriptSeed.some((entry) => entry.role === 'assistant' && entry.text.trim() === greeting)
              : false;

            if (greeting && !hasGreeting) {
              const assistantGreeting: TranscriptEntry = {
                id: `live-greeting-${Date.now()}`,
                role: 'assistant',
                text: greeting,
                timestamp: Date.now(),
              };
              transcriptSeed.push(assistantGreeting);
              onMessage?.('assistant', greeting);
            }
            setTranscript(transcriptSeed);
            transcriptRef.current = transcriptSeed;
            break;

          case 'audio':
            // Stream audio chunk to speaker
            if (msg.data) {
              void queueAudioChunk(msg.data);
            }
            break;

          case 'transcript':
            console.log('[Voice] Transcript:', msg.role, msg.text?.slice(0, 60));
            if (msg.text) {
              const entry: TranscriptEntry = {
                id: `voice-${msg.role || 'assistant'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                role: msg.role === 'user' ? 'user' : 'assistant',
                text: msg.text,
                timestamp: Date.now(),
              };
              appendTranscript(entry);
              onMessage?.(entry.role as 'user' | 'assistant', msg.text);
            }
            break;

          case 'interrupted':
            console.log('[Voice] Interrupted — clearing audio queue');
            clearAudioQueue();
            setWasInterrupted(true);
            break;

          case 'end':
            // Model finished speaking turn
            // Keep connection open for next turn
            break;

          case 'error':
            console.error('[Voice] Server error:', msg.message);
            setError(new Error(msg.message || 'Voice server error'));
            break;
        }
      };

      ws.onerror = (ev) => {
        console.error('[Voice] WebSocket error:', ev);
        setError(new Error('Voice connection failed. Please try again.'));
        setConnectionState('error');
      };

      ws.onclose = (event) => {
        console.warn('[Voice] WebSocket closed:', event.code, event.reason || 'no reason provided');
        // Only update state if we didn't intentionally close
        if (connectionStateRef.current === 'active' || connectionStateRef.current === 'connecting') {
          setConnectionState('ended');
        }
        stopMicCapture();
        clearTimers();
      };

    } catch {
      setError(new Error('Failed to connect to voice server.'));
      setConnectionState('error');
    }
  }, [
    appendTranscript,
    clearAudioQueue,
    clearTimers,
    config.assistantName,
    config.systemPrompt,
    config.voice,
    config.welcomeMessage,
    connectionState,
    initialHistory,
    onMessage,
    queueAudioChunk,
    ensureMicCaptureStarted,
    options.agentId,
    options.workspaceId,
    stopMicCapture,
  ]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimers();
      stopMicCapture();

      const ws = wsRef.current;
      if (ws) {
        try { ws.send(JSON.stringify({ type: 'stop' })); } catch { /* ignore */ }
        ws.close();
        wsRef.current = null;
      }

      if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
        void outputAudioContextRef.current.close();
      }
    };
  }, [clearTimers, stopMicCapture]);

  return {
    connectionState,
    transcript,
    isAssistantSpeaking,
    error,
    startChat,
    stopChat,
    resetConnection,
    audioVisualizerData,
    wasInterrupted,
    isMuted,
    toggleMute,
    callDuration,
  };
}
