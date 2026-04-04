# Coreply Realtime Voice Server

Real-time voice AI backend — connects browser audio to Google Gemini Live API over WebSockets.

## Architecture

```
Browser Mic (PCM 16kHz) ⇄ WebSocket ⇄ This Server ⇄ Gemini Live API (bi-directional)
```

## Quick Start

### 1. Install dependencies

```bash
cd realtime-voice-server
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and set your GEMINI_API_KEY
```

### 3. Run the server

```bash
# Development (auto-reload)
npm run dev

# Production
npm start
```

### 4. Test with the browser client

Open `client-example.html` in Chrome (must be served over `localhost` or `https` for microphone access).

You can also use the VS Code Live Server extension or:
```bash
npx serve .
```

## Message Protocol

### Client → Server

| Type    | Payload                                      | Description              |
|---------|----------------------------------------------|--------------------------|
| `start` | `{ config?: { voiceName, systemInstruction } }` | Initialize Gemini session |
| `audio` | `{ data: "<base64 PCM 16-bit 16kHz>" }`      | Stream audio chunk       |
| `stop`  | `{}`                                          | End session              |

### Server → Client

| Type             | Payload                        | Description                        |
|------------------|--------------------------------|------------------------------------|
| `connected`      | `{ sessionId }`                | WebSocket session created          |
| `setup_complete` | `{ sessionId }`                | Gemini Live ready — start sending audio |
| `audio`          | `{ data: "<base64 PCM 24kHz>" }` | AI voice audio chunk               |
| `transcript`     | `{ role, text }`               | Text transcript (user or assistant)|
| `interrupted`    | `{}`                           | User interrupted AI speech         |
| `error`          | `{ message }`                  | Error occurred                     |
| `end`            | `{}`                           | Turn complete                      |

## WebSocket Endpoint

```
ws://localhost:3002/ws/voice
```

Health check: `GET http://localhost:3002/`

## Deployment (PM2)

```bash
cd /var/www/coreply/realtime-voice-server
npm install
pm2 start "npx tsx server.ts" --name coreply-voice -- --max-memory-restart 256M
pm2 save
```

Or add to your existing `ecosystem.config.cjs`:
```js
{
  name: 'coreply-voice',
  script: 'npx',
  args: 'tsx server.ts',
  cwd: '/var/www/coreply/realtime-voice-server',
  env: { NODE_ENV: 'production' }
}
```

## Nginx Config (wss:// proxy)

Add to your existing Nginx server block:

```nginx
location /ws/voice {
    proxy_pass http://127.0.0.1:3002;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_read_timeout 86400;
}
```

Then reload: `sudo nginx -t && sudo systemctl reload nginx`

## Notes

- This is a **standalone** module — it does not modify any existing Coreply code.
- It runs on port **3002** (separate from the main backend on 3001).
- The Gemini API key is loaded from `.env` and **never exposed** to the browser.
- Supports multiple concurrent sessions (each browser tab = one session).
