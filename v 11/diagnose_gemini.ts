/**
 * Gemini Connectivity Diagnostic
 *
 * Zero external dependencies — uses native fetch() only.
 * Run:  npx tsx diagnose_gemini.ts
 */

import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';

const DEFAULT_GEMINI_LIVE_MODEL = 'gemini-3.1-flash-live-preview';
const LEGACY_GEMINI_LIVE_MODEL_ALIASES: Record<string, string> = {
  'gemini-2.0-flash-live-001': DEFAULT_GEMINI_LIVE_MODEL,
  'gemini-live-2.5-flash-preview': DEFAULT_GEMINI_LIVE_MODEL,
};

function loadEnvFile(filePath: string) {
  if (!existsSync(filePath)) {
    return;
  }

  const content = readFileSync(filePath, 'utf-8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const equalsIndex = trimmed.indexOf('=');
    if (equalsIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, equalsIndex).trim();
    const value = trimmed.slice(equalsIndex + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(resolve(process.cwd(), 'server/.env'));
loadEnvFile(resolve(process.cwd(), '.env'));
loadEnvFile(resolve(process.cwd(), 'realtime-voice-server/.env'));

function resolveGeminiLiveModel(configuredModel?: string) {
  const candidate = configuredModel?.trim() || DEFAULT_GEMINI_LIVE_MODEL;
  return LEGACY_GEMINI_LIVE_MODEL_ALIASES[candidate] || candidate;
}

async function diagnoseGemini() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  const liveModel = resolveGeminiLiveModel(process.env.GEMINI_LIVE_MODEL);

  console.log('');
  console.log('═══════════════════════════════════════════════');
  console.log('  Gemini Connectivity Diagnostic');
  console.log('═══════════════════════════════════════════════');
  console.log(`CWD:        ${process.cwd()}`);
  console.log(`API Key:    ${apiKey ? 'Found (starts with ' + apiKey.substring(0, 8) + '...)' : 'NOT FOUND'}`);
  console.log('');

  if (!apiKey) {
    console.error('CRITICAL: No GEMINI_API_KEY or GOOGLE_API_KEY in any .env file.');
    console.error('Checked: server/.env, .env, realtime-voice-server/.env');
    process.exit(1);
  }

  // ── Test 1: REST API (generateContent) ────────────────────
  console.log('── Test 1: REST API (gemini-2.0-flash) ──');
  try {
    const start1 = Date.now();
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Respond with only the word PONG' }] }],
        }),
      }
    );
    const data = await res.json();
    const ms1 = Date.now() - start1;

    if (res.ok) {
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      console.log(`   OK (${ms1}ms) -> "${text}"`);
    } else {
      console.log(`   FAIL: ${res.status} ${res.statusText}`);
      console.log(`   Detail: ${JSON.stringify(data.error?.message || data)}`);
    }
  } catch (err: any) {
    console.log(`   Network error: ${err.message}`);
  }

  // ── Test 2: Live API model availability ───────────────────
  console.log('');
  console.log(`── Test 2: Live API Model (${liveModel}) ──`);
  try {
    const res2 = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${liveModel}?key=${apiKey}`
    );
    const data2 = await res2.json();

    if (res2.ok) {
      console.log(`   OK: ${data2.displayName || data2.name}`);
      console.log(`   Methods: ${data2.supportedGenerationMethods?.join(', ') || 'unknown'}`);
    } else if (res2.status === 404) {
      console.log('   INFO: Live models are not exposed by this REST lookup endpoint in v1beta.');
      console.log('   INFO: Use the realtime WebSocket server path as the real connectivity test for Live.');
    } else {
      console.log(`   FAIL: ${res2.status}`);
      console.log(`   Detail: ${JSON.stringify(data2.error?.message || data2)}`);
    }
  } catch (err: any) {
    console.log(`   Network error: ${err.message}`);
  }

  // ── Test 3: Native Audio model ────────────────────────────
  console.log('');
  console.log('── Test 3: Native Audio Model (gemini-2.5-flash-native-audio) ──');
  try {
    const res3 = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-native-audio-preview-12-2025?key=${apiKey}`
    );
    const data3 = await res3.json();

    if (res3.ok) {
      console.log(`   OK: ${data3.displayName || data3.name}`);
    } else {
      console.log(`   FAIL: ${res3.status}`);
      console.log(`   Detail: ${JSON.stringify(data3.error?.message || data3)}`);
    }
  } catch (err: any) {
    console.log(`   Network error: ${err.message}`);
  }

  // ── Test 4: Voice server health ───────────────────────────
  console.log('');
  console.log('── Test 4: Voice Server Health (localhost:3002) ──');
  try {
    const res4 = await fetch('http://localhost:3002/');
    const data4 = await res4.json();
    console.log(`   OK — Sessions: ${data4.activeSessions}, Model: ${data4.model}, Uptime: ${Math.floor(data4.uptime)}s`);
  } catch {
    console.log(`   Not reachable (expected if running remotely)`);
  }

  console.log('');
  console.log('═══════════════════════════════════════════════');
  console.log('  Done');
  console.log('═══════════════════════════════════════════════');
}

diagnoseGemini().catch(console.error);
