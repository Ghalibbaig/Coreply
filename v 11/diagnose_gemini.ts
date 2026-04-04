import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
import { resolve } from 'path';

// Load environment from the specific server directory
dotenv.config({ path: resolve(process.cwd(), 'server/.env') });

async function diagnoseGemini() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  
  console.log('--- 🛡️ Gemini Connectivity Diagnostic ---');
  console.log(`📍 Execution CWD: ${process.cwd()}`);
  console.log(`🔑 API Key Found: ${apiKey ? '✅ Yes (Starts with ' + apiKey.substring(0, 4) + ')' : '❌ No'}`);

  if (!apiKey) {
    console.error('CRITICAL: No API Key found in environment variables.');
    return;
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-native-audio-preview-12-2025' });

  console.log('📡 Attempting "Ping" request to Google AI...');

  try {
    const start = Date.now();
    const result = await model.generateContent("Respond with only the word 'PONG'");
    const response = await result.response;
    const text = response.text();
    const duration = Date.now() - start;

    if (text.trim().includes('PONG')) {
      console.log(`✅ Success! Response: ${text.trim()} (${duration}ms)`);
      console.log('✨ Your API Key and Network connection are healthy.');
    } else {
      console.warn(`⚠️ Unexpected response: ${text.trim()}`);
    }
  } catch (error: any) {
    console.error('❌ Connectivity Failed!');
    if (error.status === 403) {
      console.error('   Error 403: Permission Denied. Check if the API Key is valid and the Gemini API is enabled in Google Cloud Console.');
    } else if (error.status === 429) {
      console.error('   Error 429: Quota Exhausted. You are being rate-limited.');
    } else {
      console.error(`   Details: ${error.message}`);
    }
  }
}

diagnoseGemini();
