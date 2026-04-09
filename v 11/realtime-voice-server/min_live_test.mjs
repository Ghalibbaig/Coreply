import 'dotenv/config';
import { GoogleGenAI, Modality } from '@google/genai';

const model = process.argv[2] || process.env.GEMINI_LIVE_MODEL || 'gemini-3.1-flash-live-preview';
const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

if (!apiKey) {
  console.error('MIN_TEST missing GEMINI_API_KEY/GOOGLE_API_KEY');
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey, apiVersion: 'v1alpha' });
let eventCount = 0;

try {
  const session = await ai.live.connect({
    model,
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
      systemInstruction: 'You are a helpful voice assistant. Keep responses concise and conversational.',
    },
    callbacks: {
      onopen: () => console.log('MIN_TEST onopen'),
      onmessage: (message) => {
        eventCount += 1;
        console.log('MIN_TEST onmessage', JSON.stringify(message));
      },
      onerror: (error) => console.log('MIN_TEST onerror', error?.message || error),
      onclose: (event) => console.log('MIN_TEST onclose', event?.code || '', event?.reason || ''),
    },
  });

  console.log('MIN_TEST connected', model);
  await new Promise((resolve) => setTimeout(resolve, 5000));
  session.close();
  await new Promise((resolve) => setTimeout(resolve, 500));
  console.log('MIN_TEST done', eventCount);
} catch (error) {
  console.error('MIN_TEST catch', error?.message || error);
  process.exit(1);
}