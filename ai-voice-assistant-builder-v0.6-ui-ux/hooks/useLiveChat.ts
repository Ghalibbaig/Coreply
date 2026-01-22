
import { useState, useRef, useCallback, useEffect } from 'react';
import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  Blob as GenAIBlob,
  FunctionDeclaration,
  Type
} from '@google/genai';
import { ChatbotConfig, TranscriptEntry } from '../types';
import { encode, decode, decodeAudioData } from '../utils/audioUtils';

const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const MAX_RETRIES = 3;
const ANALYSER_FFT_SIZE = 128;
// Silence Detection Config
const SILENCE_THRESHOLD = 0.01; // Audio level threshold to consider as speech
const SILENCE_DISCONNECT_MS = 30000; // 30 seconds

// Define the End Call Tool
const endCallTool: FunctionDeclaration = {
    name: 'end_call',
    description: 'End the voice conversation immediately. Use this when the user says goodbye, indicates they are done, or stops responding.',
    parameters: {
        type: Type.OBJECT,
        properties: {},
    },
};

const createBlob = (data: Float32Array): GenAIBlob => {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: `audio/pcm;rate=${INPUT_SAMPLE_RATE}`,
  };
};

// Helper to play a "Call Answered" sound
const playConnectSound = (ctx: AudioContext) => {
    try {
        const t = ctx.currentTime;
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(600, t);
        oscillator.frequency.exponentialRampToValueAtTime(1200, t + 0.1);
        
        gainNode.gain.setValueAtTime(0, t);
        gainNode.gain.linearRampToValueAtTime(0.15, t + 0.05); 
        gainNode.gain.exponentialRampToValueAtTime(0.001, t + 0.3); 
        
        oscillator.start(t);
        oscillator.stop(t + 0.3);
    } catch (e) {
        console.error("Audio cue failed", e);
    }
};

export function useLiveChat(
    config: ChatbotConfig, 
    onMessage?: (role: 'user' | 'assistant', text: string) => void,
    initialHistory: TranscriptEntry[] = [],
    tools: FunctionDeclaration[] = [],
    onToolCall?: (toolCalls: any[]) => Promise<any[]>
) {
  const [connectionState, setConnectionState] = useState<'idle' | 'connecting' | 'active' | 'error'>('idle');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [isAssistantSpeaking, setIsAssistantSpeaking] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const [audioVisualizerData, setAudioVisualizerData] = useState<Uint8Array | null>(null);
  const [wasInterrupted, setWasInterrupted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [callDuration, setCallDuration] = useState(0); 

  const { knowledgeSources, systemPrompt, voice, language, assistantName, activeIntegrations, enableCalendar, welcomeMessage } = config;

  const retryCountRef = useRef(0);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const sourcesRef = useRef(new Set<AudioBufferSourceNode>());
  const nextStartTimeRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const isRetryingRef = useRef(false);
  const durationTimerRef = useRef<number | null>(null);
  const hasPlayedConnectSoundRef = useRef(false); // Prevents loop sound
  
  // Use a ref to strictly block input during playback to prevent interruption
  const isAssistantSpeakingRef = useRef(false);
  
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  
  // Silence Detection Refs
  const lastUserInteractionRef = useRef<number>(0);
  const silenceCheckIntervalRef = useRef<number | null>(null);
  
  const userTextBuffer = useRef('');
  const modelTextBuffer = useRef('');
  const onMessageRef = useRef(onMessage);
  const onToolCallRef = useRef(onToolCall);

  useEffect(() => {
      onMessageRef.current = onMessage;
      onToolCallRef.current = onToolCall;
  }, [onMessage, onToolCall]);

  useEffect(() => {
      // Sync state with ref for UI updates, but logic relies on ref for speed
      if (isAssistantSpeaking) {
          // If assistant starts speaking, treat it as interaction to prevent silence timeout during long answers
          lastUserInteractionRef.current = Date.now();
      }
  }, [isAssistantSpeaking]);

  const runVisualizer = useCallback(() => {
    if (analyserRef.current && isAssistantSpeaking) {
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        setAudioVisualizerData(dataArray);
        animationFrameRef.current = requestAnimationFrame(runVisualizer);
    } else {
        setAudioVisualizerData(null);
    }
  }, [isAssistantSpeaking]);

  useEffect(() => {
    if (isAssistantSpeaking) {
        animationFrameRef.current = requestAnimationFrame(runVisualizer);
    } else {
        if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
            animationFrameRef.current = null;
        }
        setAudioVisualizerData(null);
    }
    return () => {
        if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
        }
    };
  }, [isAssistantSpeaking, runVisualizer]);


  const stopChat = useCallback(() => {
    isRetryingRef.current = false;
    hasPlayedConnectSoundRef.current = false; 
    
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    if (durationTimerRef.current) {
        window.clearInterval(durationTimerRef.current);
        durationTimerRef.current = null;
    }
    if (silenceCheckIntervalRef.current) {
        window.clearInterval(silenceCheckIntervalRef.current);
        silenceCheckIntervalRef.current = null;
    }
    
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamSourceRef.current?.disconnect();
    scriptProcessorRef.current?.disconnect();
    inputAudioContextRef.current?.close().catch(console.error);
    outputAudioContextRef.current?.close().catch(console.error);
    sessionPromiseRef.current?.then(session => session.close()).catch(() => {});
    
    mediaStreamRef.current = null;
    mediaStreamSourceRef.current = null;
    scriptProcessorRef.current = null;
    inputAudioContextRef.current = null;
    outputAudioContextRef.current = null;
    sessionPromiseRef.current = null;

    setConnectionState('idle');
    setIsAssistantSpeaking(false);
    isAssistantSpeakingRef.current = false;
    setIsMuted(false);
    nextStartTimeRef.current = 0;
    sourcesRef.current.forEach(source => source.stop());
    sourcesRef.current.clear();
    
    userTextBuffer.current = '';
    modelTextBuffer.current = '';
  }, []);
  
  const toggleMute = useCallback(() => {
      if (mediaStreamRef.current) {
          const newMutedState = !isMuted;
          mediaStreamRef.current.getAudioTracks().forEach(track => {
              track.enabled = !newMutedState;
          });
          setIsMuted(newMutedState);
      }
  }, [isMuted]);

  const _startConnection = useCallback(async () => {
    if (!mediaStreamRef.current) {
      setError(new Error("Microphone stream not available."));
      setConnectionState('error');
      return;
    }

    if (!inputAudioContextRef.current || inputAudioContextRef.current.state === 'closed') {
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ 
          sampleRate: INPUT_SAMPLE_RATE,
          latencyHint: 'interactive' 
      });
    }
    if (!outputAudioContextRef.current || outputAudioContextRef.current.state === 'closed') {
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ 
          sampleRate: OUTPUT_SAMPLE_RATE,
          latencyHint: 'interactive' 
      });
      analyserRef.current = outputAudioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = ANALYSER_FFT_SIZE;
    }

    setConnectionState('connecting');

    try {
      if (!process.env.API_KEY) throw new Error("API Key is not configured.");
      
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const getAugmentedPromptForCall = () => {
        let prompt = `SYSTEM IDENTITY & PERSONA:\n`;
        prompt += `Your name is "${assistantName}".\n`;
        if (config.role) prompt += `Your role is: ${config.role}.\n`;
        prompt += `\nCORE BEHAVIOR INSTRUCTIONS:\n${systemPrompt}\n\n`;

        if (initialHistory && initialHistory.length > 0) {
            const recentHistory = initialHistory.slice(-15).map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.text}`).join('\n');
            prompt += `\nPREVIOUS CHAT CONTEXT (Pick up from here):\n${recentHistory}\n\n`;
        }

        const currentDate = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        const currentTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        
        prompt += `CONTEXT:\n`;
        prompt += `- Current Date/Time: ${currentDate} at ${currentTime}.\n`;
        prompt += `- Language Requirement: ${language === 'Multi-language' ? 'Detect and speak the user\'s language.' : `Speak only in ${language}.`}\n`;
        prompt += `- Speaking Style: Be concise, natural, and friendly. Do NOT read out markdown.\n`;

        if (enableCalendar || activeIntegrations.includes('google-calendar')) {
            prompt += `- Capability: You can access the calendar.\n`;
        }

        const kbContent = knowledgeSources
          .filter(source => source.status === 'ready' && source.content)
          .map(source => `[Source: ${source.name}]\n${source.content}`)
          .join('\n\n');

        if (kbContent.trim().length > 0) {
            prompt += `\nKNOWLEDGE BASE:\n${kbContent}\n\n`;
        }

        const defaultGreeting = `Thank you for calling ${assistantName}, how may I help you?`;
        const greetingText = welcomeMessage && welcomeMessage.trim() ? welcomeMessage : defaultGreeting;

        prompt += `\nPROTOCOL:\n`;
        prompt += `1. As soon as the session is established, IMMEDIATELY speak the greeting: "${greetingText}". Do NOT wait for the user to speak first.\n`;
        prompt += `2. If the user says "Bye", "Goodbye", "End call", "Hang up", or "I'm done", you MUST call the "end_call" tool immediately.\n`;
        prompt += `3. BOOKING RULE: You MUST collect the user's FULL NAME before booking. When calling the booking tool, force the Date to be YYYY-MM-DD format (e.g. 2024-12-31) and Time to be HH:MM 24-hour format (e.g. 14:00).\n`;

        return prompt;
      };

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
          systemInstruction: getAugmentedPromptForCall(),
          tools: [{ functionDeclarations: [endCallTool, ...tools] }], 
          thinkingConfig: { thinkingBudget: 0 },
        },
        callbacks: {
          onopen: () => {
            if (!inputAudioContextRef.current || inputAudioContextRef.current.state === 'closed' || !mediaStreamRef.current) {
              sessionPromise.then(session => session.close()).catch(console.error);
              return;
            }

            retryCountRef.current = 0;
            isRetryingRef.current = false;
            
            // Silence Detection Setup
            lastUserInteractionRef.current = Date.now();
            
            if (silenceCheckIntervalRef.current) clearInterval(silenceCheckIntervalRef.current);
            silenceCheckIntervalRef.current = window.setInterval(() => {
                // If assistant is speaking, pause timers (updated via isAssistantSpeakingRef)
                if (isAssistantSpeakingRef.current) {
                    lastUserInteractionRef.current = Date.now();
                    return;
                }

                const timeSinceLastInteraction = Date.now() - lastUserInteractionRef.current;

                // Auto Disconnect after extended silence
                if (timeSinceLastInteraction > SILENCE_DISCONNECT_MS) {
                    console.log("Auto-disconnecting due to inactivity.");
                    stopChat();
                }
            }, 1000);

            // Call Duration Timer
            setCallDuration(0);
            if (durationTimerRef.current) clearInterval(durationTimerRef.current);
            durationTimerRef.current = window.setInterval(() => {
                setCallDuration(prev => prev + 1);
            }, 1000);
            
            if(mediaStreamSourceRef.current) mediaStreamSourceRef.current.disconnect();
            if(scriptProcessorRef.current) scriptProcessorRef.current.disconnect();

            const bufferSize = 1024; 
            const scriptProcessor = inputAudioContextRef.current.createScriptProcessor(bufferSize, 1, 1);
            scriptProcessorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (audioProcessingEvent: AudioProcessingEvent) => {
                // STRICT GATE: If assistant is speaking, DO NOT send audio.
                // This prevents interruption from surrounding noise or echo.
                if (isAssistantSpeakingRef.current) {
                    // We can still process silence detection here if we wanted, 
                    // but we definitely don't send data to the model.
                    return;
                }
                
                const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                
                // --- Simple Silence/Speech Detection Logic ---
                let sum = 0;
                for (let i = 0; i < inputData.length; i++) {
                    sum += inputData[i] * inputData[i];
                }
                const rms = Math.sqrt(sum / inputData.length);
                if (rms > SILENCE_THRESHOLD) {
                    lastUserInteractionRef.current = Date.now();
                }
                // ---------------------------------------------

                const pcmBlob = createBlob(inputData);
                sessionPromise.then((session) => {
                    try { session.sendRealtimeInput({ media: pcmBlob }); } catch (e) {}
                }).catch(() => {});
            };

            const source = inputAudioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
            mediaStreamSourceRef.current = source;
            source.connect(scriptProcessor);

            const gainNode = inputAudioContextRef.current.createGain();
            gainNode.gain.setValueAtTime(0, inputAudioContextRef.current.currentTime);
            scriptProcessor.connect(gainNode);
            gainNode.connect(inputAudioContextRef.current.destination);

            setConnectionState('active');
            
            // 1. Play Sound ONLY ONCE per session
            if(outputAudioContextRef.current && !hasPlayedConnectSoundRef.current) {
                playConnectSound(outputAudioContextRef.current);
                hasPlayedConnectSoundRef.current = true;
            }
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Tool Calls
            if (message.toolCall) {
                const calls = message.toolCall.functionCalls;
                if (calls.some(call => call.name === 'end_call')) {
                    sessionPromise.then(session => {
                        session.sendToolResponse({
                            functionResponses: calls.map(c => ({ id: c.id, name: c.name, response: { result: 'Call Ended' } }))
                        });
                        setTimeout(() => stopChat(), 500); 
                    });
                    return;
                }

                // Handle other tools (booking, etc)
                if (onToolCallRef.current) {
                    const responses = await onToolCallRef.current(calls);
                    sessionPromise.then(session => {
                        session.sendToolResponse({
                            functionResponses: responses
                        });
                    });
                }
            }

            const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData && outputAudioContextRef.current && analyserRef.current) {
              // IMMEDIATELY LOCK INPUT when audio arrives
              setIsAssistantSpeaking(true);
              isAssistantSpeakingRef.current = true;

              const outputCtx = outputAudioContextRef.current;
              
              const currentTime = outputCtx.currentTime;
              if (nextStartTimeRef.current < currentTime) {
                  nextStartTimeRef.current = currentTime;
              }
              
              try {
                const audioBuffer = await decodeAudioData(decode(audioData), outputCtx, OUTPUT_SAMPLE_RATE, 1);
                const sourceNode = outputCtx.createBufferSource();
                sourceNode.buffer = audioBuffer;
                sourceNode.connect(analyserRef.current).connect(outputCtx.destination);
                sourcesRef.current.add(sourceNode);
                
                sourceNode.addEventListener('ended', () => {
                    sourcesRef.current.delete(sourceNode);
                    if (sourcesRef.current.size === 0) {
                        setIsAssistantSpeaking(false);
                        // IMPORTANT: Add a slight delay before unlocking input
                        // This prevents the tail end of the AI speech echoing back into the mic and interrupting itself
                        setTimeout(() => {
                            isAssistantSpeakingRef.current = false;
                        }, 800); 
                    }
                });

                sourceNode.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
              } catch (e) {
                console.warn("Failed to decode or play audio chunk", e);
              }
            }

            if (message.serverContent?.inputTranscription?.text) {
                const text = message.serverContent.inputTranscription.text;
                userTextBuffer.current += text;
                setTranscript(prev => {
                    const last = prev[prev.length - 1];
                    if (last?.role === 'user' && last.id.startsWith('user-stream')) {
                        return [...prev.slice(0, -1), { ...last, text: last.text + text, timestamp: Date.now() }];
                    }
                    return [...prev, { id: `user-stream-${Date.now()}`, role: 'user', text, timestamp: Date.now() }];
                });
            }
            if (message.serverContent?.outputTranscription?.text) {
                const text = message.serverContent.outputTranscription.text;
                modelTextBuffer.current += text;
                setTranscript(prev => {
                    const last = prev[prev.length - 1];
                    if (last?.role === 'assistant' && last.id.startsWith('assistant-stream')) {
                        return [...prev.slice(0, -1), { ...last, text: last.text + text, timestamp: Date.now() }];
                    }
                    return [...prev, { id: `assistant-stream-${Date.now()}`, role: 'assistant', text, timestamp: Date.now() }];
                });
            }

            if (message.serverContent?.turnComplete || message.serverContent?.interrupted) {
                if (userTextBuffer.current.trim()) {
                    onMessageRef.current?.('user', userTextBuffer.current.trim());
                    userTextBuffer.current = '';
                }
                if (modelTextBuffer.current.trim()) {
                    onMessageRef.current?.('assistant', modelTextBuffer.current.trim());
                    modelTextBuffer.current = '';
                }
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(source => source.stop());
              sourcesRef.current.clear();
              setIsAssistantSpeaking(false);
              setWasInterrupted(true);
              setTimeout(() => setWasInterrupted(false), 500);
              // Unlock input on interruption (though interruption usually means input was already sent)
              isAssistantSpeakingRef.current = false;
              nextStartTimeRef.current = 0;
            }
          },
          onclose: () => {
            if (!isRetryingRef.current) stopChat();
          },
          onerror: (errEvent: ErrorEvent) => {
            sessionPromise.then(s => s.close()).catch(() => {});
            if (sessionPromiseRef.current === sessionPromise) sessionPromiseRef.current = null;
            
            const errString = JSON.stringify(errEvent) + (errEvent.message || "");
            const isQuotaError = errString.includes('429') || errString.toLowerCase().includes('quota');

            if (isQuotaError) {
                setError(new Error('AI Quota Exceeded. Please check your Gemini API limits.'));
                setConnectionState('error');
                stopChat();
                return;
            }

            if (retryCountRef.current < MAX_RETRIES) {
                isRetryingRef.current = true;
                retryCountRef.current++;
                const delay = 1000 * retryCountRef.current;
                retryTimerRef.current = window.setTimeout(() => {
                    retryTimerRef.current = null;
                    _startConnection();
                }, delay);
            } else {
                setError(new Error('Live connection failed due to network issues.'));
                setConnectionState('error');
                isRetryingRef.current = false;
                stopChat();
            }
          },
        },
      });
      sessionPromiseRef.current = sessionPromise;

    } catch (err: any) {
      console.error('Failed to start chat session:', err);
      const errorMsg = err.message || JSON.stringify(err);
      if (errorMsg.includes('429') || errorMsg.toLowerCase().includes('quota')) {
          setError(new Error("Gemini API Quota Exceeded (429). Check billing."));
      } else {
          setError(err);
      }
      setConnectionState('error');
      stopChat();
    }
  }, [stopChat, knowledgeSources, systemPrompt, voice, language, assistantName, activeIntegrations, enableCalendar, welcomeMessage, initialHistory, tools]);

  const startChat = useCallback(async () => {
    if (connectionState !== 'idle' && connectionState !== 'error') return;
    if (!process.env.API_KEY) {
      setError(new Error("API Key is not configured."));
      setConnectionState('error');
      return;
    }
    setError(null);
    setTranscript([]);
    setCallDuration(0); 
    retryCountRef.current = 0;
    isRetryingRef.current = false;
    hasPlayedConnectSoundRef.current = false; // Reset for user initiated call
    try {
      if (!mediaStreamRef.current || !mediaStreamRef.current.active) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
      }
      _startConnection();
    } catch (err: any) {
      console.error('Microphone access error:', err);
      setError(new Error("Microphone access was denied."));
      setConnectionState('error');
    }
  }, [connectionState, _startConnection]);

  useEffect(() => () => stopChat(), [stopChat]);

  return { connectionState, transcript, isAssistantSpeaking, error, startChat, stopChat, audioVisualizerData, wasInterrupted, isMuted, toggleMute, callDuration };
}
