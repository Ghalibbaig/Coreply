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

import 'dotenv/config';
import { createServer, IncomingMessage } from 'http';
import { RawData, WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, Session } from '@google/genai';
import { randomUUID } from 'crypto';

// ─── Configuration ───────────────────────────────────────────────────────────

const PORT = parseInt(process.env.PORT || '3002', 10);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_LIVE_MODEL = process.env.GEMINI_LIVE_MODEL || 'gemini-2.0-flash-live-001';
const DEFAULT_VOICE = process.env.DEFAULT_VOICE || 'Kore';
const SYSTEM_INSTRUCTION = process.env.SYSTEM_INSTRUCTION || 'You are a helpful voice assistant. Keep responses concise and conversational.';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
const MAX_RETRIES = 3;
const MAX_SESSIONS = parseInt(process.env.MAX_SESSIONS || '20', 10);
const SESSION_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes idle timeout
const MAX_INSTRUCTION_LENGTH = 2000;
const MAX_PENDING_AUDIO_CHUNKS = 400;

if (!GEMINI_API_KEY) {
  console.error('FATAL: GEMINI_API_KEY environment variable is required.');
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

// ─── Types ───────────────────────────────────────────────────────────────────

interface VoiceSession {
  id: string;
  ws: WebSocket;
  geminiSession: Session | null;
  isActive: boolean;
  isConnecting: boolean;
  createdAt: number;
  lastActivityAt: number;
  voiceName: string;
  systemInstruction: string;
  audioChunksReceived: number;
  audioChunksSentToGemini: number;
  pendingAudioChunks: string[];
}

interface ClientMessage {
  type: 'start' | 'audio' | 'stop';
  data?: string;           // base64 audio for "audio" type
  config?: {
    voiceName?: string;
    systemInstruction?: string;
  };
}

interface ServerMessage {
  type: 'connected' | 'audio' | 'transcript' | 'interrupted' | 'error' | 'end' | 'setup_complete';
  sessionId?: string;
  data?: string;
  role?: 'user' | 'assistant';
  text?: string;
  message?: string;
}

// ─── Session Manager ─────────────────────────────────────────────────────────

const sessions = new Map<string, VoiceSession>();

function createSession(ws: WebSocket): VoiceSession {
  const session: VoiceSession = {
    id: randomUUID(),
    ws,
    geminiSession: null,
    isActive: false,
    isConnecting: false,
    createdAt: Date.now(),
    lastActivityAt: Date.now(),
    voiceName: DEFAULT_VOICE,
    systemInstruction: SYSTEM_INSTRUCTION,
    audioChunksReceived: 0,
    audioChunksSentToGemini: 0,
    pendingAudioChunks: [],
  };
  sessions.set(session.id, session);
  return session;
}

function destroySession(sessionId: string): void {
  const session = sessions.get(sessionId);
  if (!session) return;

  session.isActive = false;
  session.isConnecting = false;

  // Log audio stats before destroying
  console.log(`[${sessionId.slice(0, 8)}] Audio stats: ${session.audioChunksReceived} received, ${session.audioChunksSentToGemini} sent to Gemini`);
  session.pendingAudioChunks = [];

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

/** Validate WebSocket upgrade origin against allowlist */
function isOriginAllowed(origin: string | undefined): boolean {
  if (ALLOWED_ORIGINS.length === 0) return true; // no restriction configured
  if (!origin) return false;
  return ALLOWED_ORIGINS.some(allowed => origin.startsWith(allowed));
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
          systemInstruction: {
            parts: [{ text: session.systemInstruction }],
          },
        },
        callbacks: {
          // ── Setup Complete ──────────────────────────────────
          onopen: () => {
            console.log(`[${session.id.slice(0, 8)}] Gemini Live connection opened`);
            session.isActive = true;
            if (session.pendingAudioChunks.length > 0) {
              console.log(`[${session.id.slice(0, 8)}] Flushing ${session.pendingAudioChunks.length} buffered audio chunks`);
              for (const chunk of session.pendingAudioChunks) {
                sendAudioToGemini(session, chunk);
              }
              session.pendingAudioChunks = [];
            }
            sendToClient(session.ws, { type: 'setup_complete', sessionId: session.id });
          },

          // ── Incoming Messages from Gemini ───────────────────
          onmessage: (message: any) => {
            if (!session.isActive || session.ws.readyState !== WebSocket.OPEN) return;

            // Audio output from the model
            const serverContent = message.serverContent;
            if (serverContent) {
              // Check if model was interrupted (turn_complete while generating)
              if (serverContent.interrupted) {
                sendToClient(session.ws, { type: 'interrupted' });
                return;
              }

              const parts = serverContent.modelTurn?.parts;
              if (parts) {
                for (const part of parts) {
                  // Audio chunk — forward to browser immediately
                  if (part.inlineData?.data) {
                    sendToClient(session.ws, {
                      type: 'audio',
                      data: part.inlineData.data,
                    });
                  }

                  // Text transcript from model
                  if (part.text) {
                    sendToClient(session.ws, {
                      type: 'transcript',
                      role: 'assistant',
                      text: part.text,
                    });
                  }
                }
              }

              // Turn complete — model finished speaking
              if (serverContent.turnComplete) {
                sendToClient(session.ws, { type: 'end' });
              }
            }

            // Tool calls (future extensibility)
            if (message.toolCall) {
              console.log(`[${session.id.slice(0, 8)}] Tool call received:`, message.toolCall);
              // TODO: Handle tool calls and send toolResponse back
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
            console.log(`[${session.id.slice(0, 8)}] Gemini Live connection closed`, event?.code || '');
            const wasActive = session.isActive;
            session.isActive = false;
            session.geminiSession = null;
            // Only send 'end' if session was still active (avoid duplicate after 'stop')
            if (wasActive && session.ws.readyState === WebSocket.OPEN) {
              sendToClient(session.ws, { type: 'end' });
            }
          },
        },
      });

      session.geminiSession = geminiSession;
      if (session.isActive && session.pendingAudioChunks.length > 0) {
        console.log(`[${session.id.slice(0, 8)}] Flushing ${session.pendingAudioChunks.length} buffered audio chunks after session assignment`);
        for (const chunk of session.pendingAudioChunks) {
          sendAudioToGemini(session, chunk);
        }
        session.pendingAudioChunks = [];
      }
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
    media: {
      data,
      mimeType: 'audio/pcm;rate=16000',
    },
  });
  session.audioChunksSentToGemini++;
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
      if (session.geminiSession) {
        sendToClient(session.ws, { type: 'error', message: 'Session already started' });
        return;
      }

      // Apply optional per-session config (with sanitization)
      if (msg.config?.voiceName) {
        // Only allow known safe voice names (alphanumeric + spaces)
        const voice = String(msg.config.voiceName).replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 50);
        if (voice) session.voiceName = voice;
      }
      if (msg.config?.systemInstruction) {
        // Truncate to prevent prompt injection abuse
        session.systemInstruction = String(msg.config.systemInstruction).slice(0, MAX_INSTRUCTION_LENGTH);
      }

      try {
        await ensureGeminiLiveSession(session);
        sendToClient(session.ws, { type: 'connected', sessionId: session.id });
      } catch (err: any) {
        console.error(`[${session.id.slice(0, 8)}] Failed to start:`, err.message);
        sendToClient(session.ws, { type: 'error', message: `Connection failed: ${err.message}` });
        destroySession(session.id);
      }
      break;
    }

    // ── AUDIO: Stream audio chunk to Gemini ───────────────────
    case 'audio': {
      if (!msg.data) return;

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

    // ── STOP: End the session ─────────────────────────────────
    case 'stop': {
      sendToClient(session.ws, { type: 'end' });
      destroySession(session.id);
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
      console.warn(`Rejected connection from origin: ${info.origin}`);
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
