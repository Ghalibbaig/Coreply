/**
 * ═══════════════════════════════════════════════════════════════
 * Coreply Realtime Voice Server
 * ═══════════════════════════════════════════════════════════════
 *
 * Production-ready WebSocket server that bridges browser audio
 * to the Google Gemini Live API for bi-directional voice streaming.
 *
 * Architecture:
 *   Browser Mic (PCM 16kHz) ⇄ WebSocket ⇄ This Server ⇄ Gemini Live API
 *
 * Message Protocol:
 *   Client → Server:  { type: "start", config? }
 *                      { type: "audio", data: base64 }
 *                      { type: "stop" }
 *   Server → Client:  { type: "connected", sessionId }
 *                      { type: "audio", data: base64 }
 *                      { type: "transcript", role, text }
 *                      { type: "interrupted" }
 *                      { type: "error", message }
 *                      { type: "end" }
 */

import { createServer, IncomingMessage } from 'http';
import { RawData, WebSocketServer, WebSocket } from 'ws';
import { Blob, GoogleGenAI, Modality, Session } from '@google/genai';
import { randomUUID } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

for (const candidate of [
  path.join(__dirname, '.env.local'),
  path.join(__dirname, '.env'),
  path.join(__dirname, '..', '.env.local'),
  path.join(__dirname, '..', '.env'),
  path.join(__dirname, '..', 'server', '.env.local'),
  path.join(__dirname, '..', 'server', '.env'),
]) {
  if (existsSync(candidate)) {
    dotenv.config({ path: candidate, override: false });
  }
}

// ─── Configuration ───────────────────────────────────────────────────────────

const DEFAULT_GEMINI_LIVE_MODEL = 'gemini-3.1-flash-live-preview';
const GEMINI_LIVE_API_VERSION = 'v1alpha';
const LEGACY_GEMINI_LIVE_MODEL_ALIASES: Record<string, string> = {
  'gemini-2.0-flash-live-001': DEFAULT_GEMINI_LIVE_MODEL,
  'gemini-live-2.5-flash-preview': DEFAULT_GEMINI_LIVE_MODEL,
};
const SUPPORTED_GEMINI_LIVE_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede']);

function resolveGeminiLiveModel(configuredModel?: string) {
  const candidate = configuredModel?.trim() || DEFAULT_GEMINI_LIVE_MODEL;
  const normalized = LEGACY_GEMINI_LIVE_MODEL_ALIASES[candidate] || candidate;

  if (normalized !== candidate) {
    console.warn(`[Voice] Replacing legacy Gemini Live model "${candidate}" with "${normalized}".`);
  }

  return normalized;
}

function resolveGeminiLiveVoice(configuredVoice?: string) {
  const candidate = configuredVoice?.trim() || DEFAULT_VOICE;

  if (!SUPPORTED_GEMINI_LIVE_VOICES.has(candidate)) {
    console.warn(`[Voice] Unsupported Gemini Live voice "${candidate}" requested. Falling back to "${DEFAULT_VOICE}".`);
    return DEFAULT_VOICE;
  }

  return candidate;
}

const PORT = parseInt(process.env.PORT || '3002', 10);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_LIVE_MODEL = resolveGeminiLiveModel(process.env.GEMINI_LIVE_MODEL);
const DEFAULT_VOICE = process.env.DEFAULT_VOICE || 'Kore';
const SYSTEM_INSTRUCTION = process.env.SYSTEM_INSTRUCTION || 'You are a helpful voice assistant. Keep responses concise and conversational.';
const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'https://coreply.my',
  'https://app.coreply.com',
];
const ALLOWED_ORIGINS = Array.from(new Set([
  ...DEFAULT_ALLOWED_ORIGINS,
  ...(process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
]));
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const MAX_RETRIES = 3;
const MAX_SESSIONS = parseInt(process.env.MAX_SESSIONS || '20', 10);
const SESSION_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes idle timeout
const MAX_INSTRUCTION_LENGTH = 2000;
const MAX_PENDING_AUDIO_CHUNKS = 400;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

if (!GEMINI_API_KEY) {
  console.error('FATAL: GEMINI_API_KEY environment variable is required.');
  process.exit(1);
}

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('FATAL: SUPABASE_URL and SUPABASE_SERVICE_KEY environment variables are required.');
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey: GEMINI_API_KEY,
  apiVersion: GEMINI_LIVE_API_VERSION,
});

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

console.log(`[Voice] Allowed websocket origins: ${ALLOWED_ORIGINS.join(', ')}`);

// ─── Types ───────────────────────────────────────────────────────────────────

interface VoiceSession {
  id: string;
  ws: WebSocket;
  geminiSession: Session | null;
  isAuthorized: boolean;
  isActive: boolean;
  isConnecting: boolean;
  isStopping: boolean;
  createdAt: number;
  lastActivityAt: number;
  accessMode: 'authenticated' | 'public' | null;
  workspaceId: string | null;
  agentId: string | null;
  userId: string | null;
  voiceName: string;
  systemInstruction: string;
  tools: Array<{ name: string; description?: string; parameters?: Record<string, unknown> }>;
  audioChunksReceived: number;
  audioChunksSentToGemini: number;
  pendingAudioChunks: string[];
  hasSentInitialGreeting: boolean;
  interruptedSentThisTurn: boolean;
  pendingGracefulClose: boolean;
  gracefulCloseTimer: NodeJS.Timeout | null;
}

type ClientAuth =
  | {
      mode: 'authenticated';
      accessToken: string;
      workspaceId: string;
      agentId: string;
    }
  | {
      mode: 'public';
      workspaceId: string;
      agentId: string;
    };

interface ClientMessage {
  type: 'start' | 'audio' | 'stop' | 'tool_response' | 'inactivity_reminder';
  data?: string;           // base64 audio for "audio" type
  functionResponses?: Array<{ id?: string; name?: string; response?: Record<string, unknown> }>;
  auth?: ClientAuth;
  config?: {
    voiceName?: string;
    systemInstruction?: string;
    tools?: Array<{ name: string; description?: string; parameters?: Record<string, unknown> }>;
  };
}

interface ServerMessage {
  type: 'connected' | 'audio' | 'transcript' | 'interrupted' | 'error' | 'end' | 'setup_complete' | 'tool_call';
  sessionId?: string;
  data?: string;
  role?: 'user' | 'assistant';
  text?: string;
  final?: boolean;
  message?: string;
  toolCalls?: Array<{ id?: string; name?: string; args?: Record<string, unknown> }>;
}

// ─── Session Manager ─────────────────────────────────────────────────────────

const sessions = new Map<string, VoiceSession>();

function createSession(ws: WebSocket): VoiceSession {
  const session: VoiceSession = {
    id: randomUUID(),
    ws,
    geminiSession: null,
    isAuthorized: false,
    isActive: false,
    isConnecting: false,
    isStopping: false,
    createdAt: Date.now(),
    lastActivityAt: Date.now(),
    accessMode: null,
    workspaceId: null,
    agentId: null,
    userId: null,
    voiceName: DEFAULT_VOICE,
    systemInstruction: SYSTEM_INSTRUCTION,
    tools: [],
    audioChunksReceived: 0,
    audioChunksSentToGemini: 0,
    pendingAudioChunks: [],
    hasSentInitialGreeting: false,
    interruptedSentThisTurn: false,
    pendingGracefulClose: false,
    gracefulCloseTimer: null,
  };
  sessions.set(session.id, session);
  return session;
}

function destroySession(sessionId: string): void {
  const session = sessions.get(sessionId);
  if (!session) return;

  session.isStopping = true;
  session.isActive = false;
  session.isConnecting = false;

  // Log audio stats before destroying
  console.log(`[${sessionId.slice(0, 8)}] Audio stats: ${session.audioChunksReceived} received, ${session.audioChunksSentToGemini} sent to Gemini`);
  session.pendingAudioChunks = [];
  if (session.gracefulCloseTimer) {
    clearTimeout(session.gracefulCloseTimer);
    session.gracefulCloseTimer = null;
  }

  // Close the Gemini Live session
  if (session.geminiSession) {
    try {
      session.geminiSession.close();
    } catch {
      // Ignore close errors during teardown
    }
    session.geminiSession = null;
  }

  sessions.delete(sessionId);
  console.log(`[${sessionId.slice(0, 8)}] Session destroyed. Active: ${sessions.size}`);
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Send a typed JSON message to the browser client */
function sendToClient(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function formatAllowedOrigins(): string {
  return ALLOWED_ORIGINS.length > 0 ? ALLOWED_ORIGINS.join(', ') : '(all origins allowed)';
}

/** Validate WebSocket upgrade origin against allowlist */
function isOriginAllowed(origin: string | undefined): boolean {
  if (ALLOWED_ORIGINS.length === 0) return true; // no restriction configured
  if (!origin) return false;
  return ALLOWED_ORIGINS.some(allowed => origin.startsWith(allowed));
}

function isUuid(value: string | undefined): value is string {
  return Boolean(value && UUID_PATTERN.test(value));
}

function normalizeToolDeclarations(tools: Array<{ name: string; description?: string; parameters?: Record<string, unknown> }>) {
  return tools
    .filter((tool) => typeof tool?.name === 'string' && tool.name.trim())
    .slice(0, 32)
    .map((tool) => ({
      name: tool.name.trim(),
      description: tool.description?.slice(0, 500),
      parameters: tool.parameters,
    }));
}

async function authorizeVoiceSession(auth: ClientAuth | undefined) {
  if (!auth) {
    throw new Error('Missing voice session authorization');
  }

  if (!isUuid(auth.workspaceId) || !isUuid(auth.agentId)) {
    throw new Error('Invalid workspace or agent id');
  }

  if (auth.mode === 'authenticated') {
    const { data, error } = await supabase.auth.getUser(auth.accessToken);
    if (error || !data.user) {
      throw new Error('Invalid or expired token');
    }

    const { data: membership, error: membershipError } = await supabase
      .from('workspace_members')
      .select('workspace_id')
      .eq('user_id', data.user.id)
      .eq('workspace_id', auth.workspaceId)
      .maybeSingle();

    if (membershipError || !membership) {
      throw new Error('No access to requested workspace');
    }

    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .select('id')
      .eq('id', auth.agentId)
      .eq('workspace_id', auth.workspaceId)
      .maybeSingle();

    if (agentError || !agent) {
      throw new Error('Agent not found in workspace');
    }

    return {
      accessMode: 'authenticated' as const,
      workspaceId: auth.workspaceId,
      agentId: auth.agentId,
      userId: data.user.id,
    };
  }

  const { data: publicAgent, error: publicAgentError } = await supabase
    .from('agents')
    .select('id, workspace_id')
    .eq('id', auth.agentId)
    .eq('workspace_id', auth.workspaceId)
    .in('status', ['Live', 'live'])
    .maybeSingle();

  if (publicAgentError || !publicAgent) {
    throw new Error('Agent is not publicly accessible');
  }

  return {
    accessMode: 'public' as const,
    workspaceId: auth.workspaceId,
    agentId: auth.agentId,
    userId: null,
  };
}

// ─── Gemini Live Connection ──────────────────────────────────────────────────

/**
 * Connect a VoiceSession to Gemini Live API with retry logic.
 * On success, audio + transcript callbacks stream data back to the browser.
 */
async function connectToGeminiLive(session: VoiceSession): Promise<void> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      console.log(`[${session.id.slice(0, 8)}] Gemini Live connect attempt ${attempt}/${MAX_RETRIES}`);

      const geminiSession = await ai.live.connect({
        model: GEMINI_LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: session.voiceName },
            },
          },
          systemInstruction: session.systemInstruction,
          ...(session.tools.length > 0 ? {
            tools: [{
              functionDeclarations: normalizeToolDeclarations(session.tools),
            }],
          } : {}),
        },
        callbacks: {
          // ── Setup Complete ──────────────────────────────────
          onopen: () => {
            console.log(`[${session.id.slice(0, 8)}] Gemini Live connection opened`);
          },

          // ── Incoming Messages from Gemini ───────────────────
          onmessage: (message: any) => {
            if (message.setupComplete) {
              if (session.isActive) {
                console.warn(`[${session.id.slice(0, 8)}] Ignoring duplicate Gemini Live setup complete event`);
                return;
              }

              console.log(`[${session.id.slice(0, 8)}] Gemini Live setup complete`, message.setupComplete.sessionId || '');
              session.isActive = true;
              session.interruptedSentThisTurn = false;

              if (session.pendingAudioChunks.length > 0) {
                console.log(`[${session.id.slice(0, 8)}] Flushing ${session.pendingAudioChunks.length} buffered audio chunks`);
                for (const chunk of session.pendingAudioChunks) {
                  sendAudioToGemini(session, chunk);
                }
                session.pendingAudioChunks = [];
              }

              sendToClient(session.ws, { type: 'setup_complete', sessionId: message.setupComplete.sessionId || session.id });

              // Trigger assistant-first greeting once per session.
              if (!session.hasSentInitialGreeting && session.geminiSession) {
                session.hasSentInitialGreeting = true;
                try {
                  session.geminiSession.sendRealtimeInput({
                    text: 'Start this call now. Greet the caller first, introduce yourself as Support Specialist, thank them for calling, then ask how you can help today.',
                  });
                } catch (err: any) {
                  console.warn(`[${session.id.slice(0, 8)}] Failed to send proactive greeting prompt:`, err?.message || err);
                }
              }
              return;
            }

            if (!session.isActive || session.ws.readyState !== WebSocket.OPEN) return;

            // Audio output from the model
            const serverContent = message.serverContent;
            if (serverContent) {
              // Check if model was interrupted (turn_complete while generating)
              if (serverContent.interrupted) {
                if (!session.interruptedSentThisTurn) {
                  session.interruptedSentThisTurn = true;
                  sendToClient(session.ws, { type: 'interrupted' });
                }
                return;
              }

              if (serverContent.inputTranscription?.text) {
                session.interruptedSentThisTurn = false;
                sendToClient(session.ws, {
                  type: 'transcript',
                  role: 'user',
                  text: serverContent.inputTranscription.text,
                  final: Boolean(serverContent.inputTranscription.finished),
                });
              }

              if (serverContent.outputTranscription?.text) {
                sendToClient(session.ws, {
                  type: 'transcript',
                  role: 'assistant',
                  text: serverContent.outputTranscription.text,
                  final: Boolean(serverContent.outputTranscription.finished),
                });
              }

              const parts = serverContent.modelTurn?.parts;
              if (parts) {
                const hasOutputTranscription = Boolean(serverContent.outputTranscription?.text);
                for (const part of parts) {
                  // Audio chunk — forward to browser immediately
                  if (part.inlineData?.data) {
                    sendToClient(session.ws, {
                      type: 'audio',
                      data: part.inlineData.data,
                    });
                  }

                  // Text transcript from model
                  if (part.text && !hasOutputTranscription) {
                    sendToClient(session.ws, {
                      type: 'transcript',
                      role: 'assistant',
                      text: part.text,
                      final: true,
                    });
                  }
                }
              }

              // Turn complete — model finished speaking
              if (serverContent.turnComplete) {
                if (session.pendingGracefulClose) {
                  completeGracefulClose(session);
                } else {
                  sendToClient(session.ws, { type: 'end' });
                }
              }
            }

            // Tool calls (future extensibility)
            if (message.toolCall) {
              console.log(`[${session.id.slice(0, 8)}] Tool call received:`, message.toolCall);
              const toolCalls = Array.isArray(message.toolCall.functionCalls)
                ? message.toolCall.functionCalls.map((call: any) => ({
                    id: call.id,
                    name: call.name,
                    args: call.args || {},
                  }))
                : [];

              if (toolCalls.length > 0) {
                sendToClient(session.ws, {
                  type: 'tool_call',
                  toolCalls,
                });
              }
            }
          },

          // ── Error ───────────────────────────────────────────
          onerror: (error: any) => {
            console.error(`[${session.id.slice(0, 8)}] Gemini Live error:`, error?.message || error);
            sendToClient(session.ws, {
              type: 'error',
              message: 'Gemini Live connection error',
            });
          },

          // ── Close ───────────────────────────────────────────
          onclose: (event: any) => {
            const closeCode = event?.code || '';
            const closeReason = event?.reason || 'no reason provided';
            console.log(`[${session.id.slice(0, 8)}] Gemini Live connection closed`, closeCode, closeReason);
            const wasActive = session.isActive;
            const wasStopping = session.isStopping;
            session.isActive = false;
            session.geminiSession = null;

            if (!wasActive && !wasStopping && session.ws.readyState === WebSocket.OPEN) {
              sendToClient(session.ws, {
                type: 'error',
                message: `Voice session closed before setup completed (${closeCode}: ${closeReason})`,
              });
            }

            // Only send 'end' if session was still active (avoid duplicate after 'stop')
            if (wasActive && session.ws.readyState === WebSocket.OPEN) {
              sendToClient(session.ws, { type: 'end' });
            }
          },
        },
      });

      session.geminiSession = geminiSession;
      console.log(`[${session.id.slice(0, 8)}] Gemini Live connected on attempt ${attempt}`);
      return; // success

    } catch (err: any) {
      lastError = err;
      console.error(`[${session.id.slice(0, 8)}] Gemini connect attempt ${attempt} failed:`, err.message);

      if (attempt < MAX_RETRIES) {
        await new Promise(r => setTimeout(r, 1000 * attempt)); // exponential backoff
      }
    }
  }

  // All retries exhausted
  throw lastError || new Error('Failed to connect to Gemini Live API');
}

async function ensureGeminiLiveSession(session: VoiceSession): Promise<void> {
  if (session.isActive || session.isConnecting) {
    return;
  }

  session.isConnecting = true;
  try {
    await connectToGeminiLive(session);
  } finally {
    session.isConnecting = false;
  }
}

function sendAudioToGemini(session: VoiceSession, data: string): void {
  if (!session.geminiSession) {
    return;
  }

  session.geminiSession.sendRealtimeInput({
    audio: {
      data,
      mimeType: 'audio/pcm;rate=16000',
    } as Blob,
  });
  session.audioChunksSentToGemini++;
}

function endAudioStream(session: VoiceSession): void {
  if (!session.geminiSession) {
    return;
  }

  try {
    session.geminiSession.sendRealtimeInput({
      audioStreamEnd: true,
    });
  } catch (err: any) {
    console.warn(`[${session.id.slice(0, 8)}] Failed to mark audio stream end:`, err?.message || err);
  }
}

function beginGracefulClose(session: VoiceSession, timeoutMs = 7000): void {
  if (session.pendingGracefulClose) {
    return;
  }

  session.pendingGracefulClose = true;
  session.isStopping = true;

  if (session.gracefulCloseTimer) {
    clearTimeout(session.gracefulCloseTimer);
  }

  session.gracefulCloseTimer = setTimeout(() => {
    console.warn(`[${session.id.slice(0, 8)}] Graceful close timeout reached, forcing teardown`);
    endAudioStream(session);
    sendToClient(session.ws, { type: 'end' });
    destroySession(session.id);
  }, timeoutMs);
}

function completeGracefulClose(session: VoiceSession): void {
  if (!session.pendingGracefulClose) {
    return;
  }

  if (session.gracefulCloseTimer) {
    clearTimeout(session.gracefulCloseTimer);
    session.gracefulCloseTimer = null;
  }

  endAudioStream(session);
  sendToClient(session.ws, { type: 'end' });
  destroySession(session.id);
}

function rawMessageToText(raw: RawData): string {
  if (typeof raw === 'string') {
    return raw;
  }

  if (Buffer.isBuffer(raw)) {
    return raw.toString('utf-8');
  }

  if (raw instanceof ArrayBuffer) {
    return Buffer.from(raw).toString('utf-8');
  }

  if (Array.isArray(raw)) {
    return Buffer.concat(raw.map((chunk) => Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))).toString('utf-8');
  }

  return Buffer.from(raw as ArrayBufferLike).toString('utf-8');
}

// ─── Client Message Handler ──────────────────────────────────────────────────

async function handleClientMessage(session: VoiceSession, raw: RawData): Promise<void> {
  let msg: ClientMessage;

  try {
    const text = rawMessageToText(raw);
    msg = JSON.parse(text);
  } catch (err: any) {
    console.error(`[${session.id.slice(0, 8)}] Invalid JSON message:`, err?.message || err);
    sendToClient(session.ws, { type: 'error', message: 'Invalid JSON message' });
    return;
  }

  switch (msg.type) {
    // ── START: Initialize Gemini Live session ─────────────────
    case 'start': {
      if (session.geminiSession || session.isAuthorized) {
        sendToClient(session.ws, { type: 'error', message: 'Session already started' });
        return;
      }

      try {
        const access = await authorizeVoiceSession(msg.auth);
        session.isAuthorized = true;
        session.accessMode = access.accessMode;
        session.workspaceId = access.workspaceId;
        session.agentId = access.agentId;
        session.userId = access.userId;
        console.log(
          `[${session.id.slice(0, 8)}] Authorized ${access.accessMode} voice session for workspace ${access.workspaceId}, agent ${access.agentId}${access.userId ? `, user ${access.userId}` : ''}`
        );
      } catch (err: any) {
        console.warn(`[${session.id.slice(0, 8)}] Authorization failed:`, err?.message || err);
        sendToClient(session.ws, { type: 'error', message: err?.message || 'Voice session authorization failed' });
        session.ws.close(1008, 'Unauthorized voice session');
        destroySession(session.id);
        return;
      }

      // Apply optional per-session config (with sanitization)
      if (msg.config?.voiceName) {
        // Only allow known safe voice names (alphanumeric + spaces)
        const voice = String(msg.config.voiceName).replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 50);
        if (voice) session.voiceName = resolveGeminiLiveVoice(voice);
      }
      if (msg.config?.systemInstruction) {
        // Truncate to prevent prompt injection abuse
        session.systemInstruction = String(msg.config.systemInstruction).slice(0, MAX_INSTRUCTION_LENGTH);
      }
      if (Array.isArray(msg.config?.tools)) {
        session.tools = normalizeToolDeclarations(msg.config.tools);
      }

      try {
        await ensureGeminiLiveSession(session);
        sendToClient(session.ws, { type: 'connected', sessionId: session.id });
      } catch (err: any) {
        console.error(`[${session.id.slice(0, 8)}] Failed to start:`, err.message);
        sendToClient(session.ws, { type: 'error', message: `Connection failed: ${err.message}` });
        session.ws.close(1011, 'Voice session startup failed');
        destroySession(session.id);
      }
      break;
    }

    // ── AUDIO: Stream audio chunk to Gemini ───────────────────
    case 'audio': {
      if (!msg.data) return;

      if (!session.isAuthorized) {
        sendToClient(session.ws, { type: 'error', message: 'Voice session has not been authorized' });
        session.ws.close(1008, 'Voice session not started');
        destroySession(session.id);
        return;
      }

      session.lastActivityAt = Date.now();
      session.audioChunksReceived++;

      if (!session.geminiSession || !session.isActive) {
        if (session.pendingAudioChunks.length < MAX_PENDING_AUDIO_CHUNKS) {
          session.pendingAudioChunks.push(msg.data);
          if (session.audioChunksReceived <= 5 || session.audioChunksReceived % 50 === 0) {
            console.warn(`[${session.id.slice(0, 8)}] Buffering audio chunk before Gemini session is active (#${session.audioChunksReceived})`);
          }
        } else if (session.audioChunksReceived <= 5 || session.audioChunksReceived % 50 === 0) {
          console.warn(`[${session.id.slice(0, 8)}] Pending audio buffer full; dropping chunk #${session.audioChunksReceived}`);
        }

        if (!session.isConnecting && session.ws.readyState === WebSocket.OPEN) {
          void ensureGeminiLiveSession(session).catch((err) => {
            console.error(`[${session.id.slice(0, 8)}] Reconnect failed while buffering audio:`, err?.message || err);
          });
        }
        return;
      }

      // Log first 5 chunks and then every 50th for debugging
      if (session.audioChunksReceived <= 5 || session.audioChunksReceived % 50 === 0) {
        console.log(`[${session.id.slice(0, 8)}] Audio chunk #${session.audioChunksReceived} received (${msg.data.length} base64 chars)`);
      }

      try {
        sendAudioToGemini(session, msg.data);
      } catch (err: any) {
        console.error(`[${session.id.slice(0, 8)}] Audio send error:`, err.message);
        // If Gemini session is dead, notify client and clean up
        if (!session.geminiSession || session.ws.readyState !== WebSocket.OPEN) {
          sendToClient(session.ws, { type: 'error', message: 'Voice session lost' });
          destroySession(session.id);
        }
      }
      break;
    }

    case 'inactivity_reminder': {
      if (!session.isAuthorized || !session.isActive || !session.geminiSession || session.pendingGracefulClose) {
        sendToClient(session.ws, { type: 'error', message: 'Voice session is not ready for the inactivity reminder' });
        return;
      }
      try {
        session.geminiSession.sendRealtimeInput({
          text: 'The caller has been quiet. In the language of the conversation, briefly ask if they are still there and whether they need help. Do not end the call.',
        });
      } catch (err) {
        console.error(`[${session.id.slice(0, 8)}] Inactivity reminder failed:`, err);
        sendToClient(session.ws, { type: 'error', message: 'Could not deliver the inactivity reminder' });
      }
      break;
    }

    // ── STOP: End the session ─────────────────────────────────
    case 'stop': {
      beginGracefulClose(session);
      if (session.geminiSession) {
        try {
          session.geminiSession.sendRealtimeInput({
            text: 'The caller is ending the call. Give a short thank-you closing sentence and politely wrap up now.',
          });
        } catch (err: any) {
          console.warn(`[${session.id.slice(0, 8)}] Failed to send graceful closing prompt:`, err?.message || err);
          completeGracefulClose(session);
        }
      } else {
        completeGracefulClose(session);
      }
      break;
    }

    case 'tool_response': {
      if (!session.geminiSession) {
        sendToClient(session.ws, { type: 'error', message: 'Voice session is not ready for tool responses' });
        return;
      }

      if (!Array.isArray(msg.functionResponses) || msg.functionResponses.length === 0) {
        sendToClient(session.ws, { type: 'error', message: 'Missing tool response payload' });
        return;
      }

      try {
        session.geminiSession.sendToolResponse({
          functionResponses: msg.functionResponses,
        });
      } catch (err: any) {
        console.error(`[${session.id.slice(0, 8)}] Tool response send error:`, err?.message || err);
        sendToClient(session.ws, { type: 'error', message: 'Failed to send tool response to Gemini Live' });
      }
      break;
    }

    default:
      sendToClient(session.ws, { type: 'error', message: `Unknown message type: ${(msg as any).type}` });
  }
}

// ─── HTTP + WebSocket Server ─────────────────────────────────────────────────

const httpServer = createServer((_req, res) => {
  // Basic health endpoint
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    status: 'ok',
    activeSessions: sessions.size,
    model: GEMINI_LIVE_MODEL,
    uptime: process.uptime(),
  }));
});

const wss = new WebSocketServer({
  server: httpServer,
  path: '/ws/voice',
  verifyClient: (info: { origin: string; req: IncomingMessage }, callback: (result: boolean, code?: number, message?: string) => void) => {
    if (!isOriginAllowed(info.origin)) {
      console.warn(`[Voice] Rejected websocket origin "${info.origin || 'unknown'}". Allowed origins: ${formatAllowedOrigins()}`);
      callback(false, 403, 'Origin not allowed');
      return;
    }
    callback(true);
  },
});

wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
  // Enforce max session limit to prevent resource exhaustion
  if (sessions.size >= MAX_SESSIONS) {
    console.warn(`Connection rejected: max sessions (${MAX_SESSIONS}) reached`);
    ws.close(1013, 'Server at capacity');
    return;
  }

  const session = createSession(ws);
  const tag = session.id.slice(0, 8);
  console.log(`[${tag}] Client connected from ${req.socket.remoteAddress}. Active: ${sessions.size}`);

  // ── Incoming messages from browser ──
  ws.on('message', async (data: RawData) => {
    try {
      await handleClientMessage(session, data);
    } catch (err: any) {
      console.error(`[${tag}] Unhandled message error:`, err.message);
      sendToClient(ws, { type: 'error', message: 'Internal server error' });
    }
  });

  // ── Client disconnect ──
  ws.on('close', (code: number, reason: Buffer) => {
    console.log(`[${tag}] Client disconnected (code: ${code}, reason: ${reason.toString() || 'none'})`);
    destroySession(session.id);
  });

  // ── WebSocket error ──
  ws.on('error', (err: Error) => {
    console.error(`[${tag}] WebSocket error:`, err.message);
    destroySession(session.id);
  });
});

// ─── Graceful Shutdown ───────────────────────────────────────────────────────

function shutdown(): void {
  console.log('\nShutting down...');
  for (const [id] of sessions) {
    destroySession(id);
  }
  wss.close(() => {
    httpServer.close(() => {
      console.log('Server stopped.');
      process.exit(0);
    });
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// ─── Session Cleanup Timer ───────────────────────────────────────────────────

setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions) {
    const idle = now - session.lastActivityAt;
    if (idle > SESSION_TIMEOUT_MS) {
      console.log(`[${id.slice(0, 8)}] Session timed out (idle ${Math.floor(idle / 1000)}s)`);
      sendToClient(session.ws, { type: 'error', message: 'Session timed out' });
      destroySession(id);
    }
  }
}, 60_000);

// ─── Start ───────────────────────────────────────────────────────────────────

httpServer.listen(PORT, () => {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Coreply Realtime Voice Server');
  console.log(`  WebSocket:  ws://localhost:${PORT}/ws/voice`);
  console.log(`  Health:     http://localhost:${PORT}/`);
  console.log(`  Model:      ${GEMINI_LIVE_MODEL}`);
  console.log(`  Voice:      ${DEFAULT_VOICE}`);
  console.log(`  Max sess:   ${MAX_SESSIONS}`);
  console.log(`  Idle timeout: ${SESSION_TIMEOUT_MS / 1000}s`);
  console.log('═══════════════════════════════════════════════════════');
});
