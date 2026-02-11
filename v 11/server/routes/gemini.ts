import { Router, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

const router = Router();

// Validate API key exists
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.error('❌ GEMINI_API_KEY not found in environment variables');
  console.error('Please set GEMINI_API_KEY in your .env file');
}

// Initialize Gemini AI client
const genAI = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

/**
 * POST /api/gemini/session
 * Create a live session for voice chat
 * 
 * Body: {
 *   modelName: string,
 *   config: object
 * }
 */
router.post('/session', async (req: Request, res: Response) => {
  try {
    if (!genAI) {
      return res.status(500).json({ 
        error: 'Gemini API not configured. Please set GEMINI_API_KEY.' 
      });
    }

    const { modelName, config } = req.body;

    if (!modelName) {
      return res.status(400).json({ 
        error: 'Missing required field: modelName' 
      });
    }

    // Note: For WebSocket-based live sessions, this is a placeholder
    // The actual implementation will depend on how Gemini Live API works
    // For now, we're returning session configuration
    
    res.json({ 
      success: true,
      message: 'Gemini session endpoint ready',
      modelName,
      timestamp: new Date().toISOString()
    });

  } catch (error: any) {
    console.error('Gemini session error:', error);
    
    // Handle rate limiting
    if (error.message?.includes('429')) {
      return res.status(429).json({ 
        error: 'API quota exceeded. Please try again later.' 
      });
    }
    
    res.status(500).json({ 
      error: 'Failed to create Gemini session',
      details: error.message 
    });
  }
});

/**
 * POST /api/gemini/chat
 * Send a text message to Gemini
 * 
 * Body: {
 *   message: string,
 *   conversationHistory?: array
 * }
 */
router.post('/chat', async (req: Request, res: Response) => {
  try {
    if (!genAI) {
      return res.status(500).json({ 
        error: 'Gemini API not configured. Please set GEMINI_API_KEY.' 
      });
    }

    const { message, conversationHistory = [] } = req.body;

    if (!message) {
      return res.status(400).json({ 
        error: 'Missing required field: message' 
      });
    }

    // Note: Placeholder for actual Gemini chat implementation
    // You'll need to implement this based on your specific Gemini API usage
    
    res.json({ 
      success: true,
      response: 'Chat endpoint ready - implementation pending',
      timestamp: new Date().toISOString()
    });

  } catch (error: any) {
    console.error('Gemini chat error:', error);
    
    if (error.message?.includes('429')) {
      return res.status(429).json({ 
        error: 'API quota exceeded. Please try again later.' 
      });
    }
    
    res.status(500).json({ 
      error: 'Failed to process chat message',
      details: error.message 
    });
  }
});

/**
 * GET /api/gemini/status
 * Check if Gemini API is configured and accessible
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    const isConfigured = !!GEMINI_API_KEY && !!genAI;
    
    res.json({
      configured: isConfigured,
      ready: isConfigured,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Status check error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
