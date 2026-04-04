import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatbotConfig, TranscriptEntry } from '../types';
import { supabase } from '../lib/supabase';
import { decode, decodeAudioData } from '../utils/audioUtils';

const OUTPUT_SAMPLE_RATE = 24000;

interface LiveChatOptions {
  workspaceId?: string;
  agentId?: string;
}

interface VoiceTurnResponse {
  success: boolean;
  response?: string;
  audioData?: string | null;
  error?: string;
}

/**
 * Server-safe voice chat hook.
 * This intentionally avoids any browser-side LLM SDK/API-key usage.
 * Voice preview remains UX-only until realtime server voice relay is implemented.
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
  const [wasInterrupted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [callDuration, setCallDuration] = useState(0);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const speechRecognitionRef = useRef<any>(null);
  const pendingTurnRef = useRef(false);
  const durationTimerRef = useRef<number | null>(null);
  // Ref so recognition.onend always sees the latest connectionState (avoids stale closure bug)
  const connectionStateRef = useRef(connectionState);

  // Keep ref in sync so recognition.onend always sees current state
  useEffect(() => {
    connectionStateRef.current = connectionState;
  }, [connectionState]);

  const appendTranscript = useCallback((entry: TranscriptEntry) => {
    setTranscript((prev) => [...prev, entry]);
  }, []);

  const playAudioBase64 = useCallback(async (base64Audio: string) => {
    if (!base64Audio) return;
    if (!outputAudioContextRef.current || outputAudioContextRef.current.state === 'closed') {
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: OUTPUT_SAMPLE_RATE,
      });
    }

    const ctx = outputAudioContextRef.current;
    const audioBytes = decode(base64Audio);
    const audioBuffer = await decodeAudioData(audioBytes, ctx, OUTPUT_SAMPLE_RATE, 1);
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    await new Promise<void>((resolve) => {
      source.onended = () => resolve();
      source.start();
    });
  }, []);

  const speakFallback = useCallback(async (text: string) => {
    if (!('speechSynthesis' in window) || !text.trim()) return;
    await new Promise<void>((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    });
  }, []);

  const requestVoiceTurn = useCallback(
    async (userText: string): Promise<VoiceTurnResponse> => {
      const { workspaceId, agentId } = options;
      if (!workspaceId || !agentId) {
        return { success: false, error: 'Voice chat requires workspace and agent context.' };
      }

      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;

      // Use authenticated endpoint for logged-in users (admin/builder preview),
      // fall back to public endpoint for anonymous website visitors.
      const voiceEndpoint = token ? '/api/gemini/voice-turn' : '/api/public/voice-turn';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        headers['x-workspace-id'] = workspaceId;
      }

      const recentHistory = transcript.slice(-10).map((msg) => ({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: msg.text,
      }));

      const response = await fetch(voiceEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          workspace_id: workspaceId,
          agent_id: agentId,
          message: userText,
          conversationHistory: recentHistory,
          voiceName: config.voice,
        }),
      });

      const data: VoiceTurnResponse = await response.json().catch(() => ({}));
      if (!response.ok) {
        return { success: false, error: data.error || 'Voice turn failed.' };
      }

      return data;
    },
    [config.voice, options, transcript]
  );

  const processUserTurn = useCallback(
    async (userText: string) => {
      const text = userText.trim();
      if (!text || pendingTurnRef.current || connectionState !== 'active') return;

      pendingTurnRef.current = true;
      const userEntry: TranscriptEntry = {
        id: `voice-user-${Date.now()}`,
        role: 'user',
        text,
        timestamp: Date.now(),
      };
      appendTranscript(userEntry);
      onMessage?.('user', text);

      try {
        setIsAssistantSpeaking(true);
        const turn = await requestVoiceTurn(text);
        if (!turn.success || !turn.response) {
          throw new Error(turn.error || 'No voice response returned.');
        }

        const assistantEntry: TranscriptEntry = {
          id: `voice-assistant-${Date.now()}`,
          role: 'assistant',
          text: turn.response,
          timestamp: Date.now(),
        };
        appendTranscript(assistantEntry);
        onMessage?.('assistant', turn.response);

        if (turn.audioData) {
          await playAudioBase64(turn.audioData);
        } else {
          await speakFallback(turn.response);
        }
      } catch (err: any) {
        setError(new Error(err?.message || 'Voice processing failed.'));
      } finally {
        setIsAssistantSpeaking(false);
        pendingTurnRef.current = false;
      }
    },
    [appendTranscript, connectionState, onMessage, playAudioBase64, requestVoiceTurn, speakFallback]
  );

  const clearTimers = useCallback(() => {
    if (durationTimerRef.current) {
      window.clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
  }, []);

  const stopRecognition = useCallback(() => {
    const rec = speechRecognitionRef.current;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.stop();
      } catch {
        // Ignore stop errors during teardown.
      }
      speechRecognitionRef.current = null;
    }
  }, []);

  const stopChat = useCallback(() => {
    clearTimers();
    stopRecognition();

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
      void outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setIsAssistantSpeaking(false);
    setConnectionState('ended');
  }, [clearTimers, stopRecognition]);

  const resetConnection = useCallback(() => {
    setError(null);
    setTranscript([]);
    setCallDuration(0);
    setConnectionState('idle');
    setIsAssistantSpeaking(false);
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

  const startRecognition = useCallback(() => {
    const SpeechRecognitionImpl = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionImpl) {
      setError(new Error('Speech recognition is not supported in this browser.'));
      return;
    }

    const recognition = new SpeechRecognitionImpl();
    recognition.lang = config.language && config.language !== 'Multi-language' ? config.language : 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event: any) => {
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalText += `${result[0]?.transcript || ''} `;
        }
      }
      const normalized = finalText.trim();
      if (normalized) {
        void processUserTurn(normalized);
      }
    };

    recognition.onerror = () => {
      // Keep session alive; transient errors are common in browser SR.
    };

    recognition.onend = () => {
      if (connectionStateRef.current === 'active' && speechRecognitionRef.current === recognition) {
        try {
          recognition.start();
        } catch {
          // Ignore restart errors.
        }
      }
    };

    speechRecognitionRef.current = recognition;
    recognition.start();

    // Trigger initial greeting if this is a fresh connection
    if (transcript.length === 0) {
        processUserTurn("User connected. Please introduce yourself.");
    }
  }, [config.language, processUserTurn, transcript.length]);

  const startChat = useCallback(async () => {
    if (connectionState !== 'idle' && connectionState !== 'error' && connectionState !== 'ended') {
      return;
    }

    setError(null);
    setConnectionState('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !isMuted;
      });

      setConnectionState('active');
      setCallDuration(0);
      clearTimers();
      durationTimerRef.current = window.setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);

      const greeting = (config.welcomeMessage || `Hello, this is ${config.assistantName || 'your assistant'}.`).trim();
      const transcriptSeed: TranscriptEntry[] = [...initialHistory];
      if (greeting) {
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
      setIsAssistantSpeaking(false);
      startRecognition();
    } catch {
      setError(new Error('Microphone access denied or unavailable.'));
      setConnectionState('error');
      stopChat();
    }
  }, [
    clearTimers,
    config.assistantName,
    config.welcomeMessage,
    connectionState,
    initialHistory,
    isMuted,
    onMessage,
    startRecognition,
    stopChat,
  ]);

  useEffect(() => {
    return () => {
      clearTimers();
      stopRecognition();
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
        void outputAudioContextRef.current.close();
      }
    };
  }, [clearTimers, stopRecognition]);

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
