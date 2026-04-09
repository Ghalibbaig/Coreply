import WebSocket from 'ws';

const ws = new WebSocket('ws://127.0.0.1:3002/ws/voice', {
  headers: {
    Origin: 'https://app.coreply.com',
  },
});
let sawConnected = false;
let sawSetupComplete = false;

const timeout = setTimeout(() => {
  console.error('VOICE_SERVER_PROBE timeout', { sawConnected, sawSetupComplete });
  ws.close();
  process.exit(1);
}, 15000);

ws.on('open', () => {
  console.log('VOICE_SERVER_PROBE open');
  ws.send(JSON.stringify({
    type: 'start',
    config: {
      voiceName: 'Kore',
      systemInstruction: 'You are a helpful voice assistant. Keep responses concise and conversational.',
    },
  }));
});

ws.on('message', (raw) => {
  const message = JSON.parse(raw.toString());
  console.log('VOICE_SERVER_PROBE message', JSON.stringify(message));

  if (message.type === 'connected') {
    sawConnected = true;
  }

  if (message.type === 'setup_complete') {
    sawSetupComplete = true;
    clearTimeout(timeout);
    ws.send(JSON.stringify({ type: 'stop' }));
    setTimeout(() => process.exit(0), 500);
  }

  if (message.type === 'error') {
    clearTimeout(timeout);
    console.error('VOICE_SERVER_PROBE server error', message.message);
    ws.close();
    process.exit(1);
  }
});

ws.on('close', (code, reason) => {
  console.log('VOICE_SERVER_PROBE close', code, reason.toString());
  if (!sawSetupComplete) {
    clearTimeout(timeout);
    process.exit(1);
  }
});

ws.on('error', (error) => {
  clearTimeout(timeout);
  console.error('VOICE_SERVER_PROBE socket error', error.message);
  process.exit(1);
});