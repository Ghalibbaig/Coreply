// Load environment variables FIRST before any other imports
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.join(__dirname, '.env');

dotenv.config({ path: envPath });

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import geminiRouter from './routes/gemini.js';
import integrationsRouter from './routes/integrations.js';
import billingRouter from './routes/billing.js';
import llmRouter from './routes/llm.js';
import channelsRouter from './routes/channels.js';
import voiceRouter from './routes/voice.js';
import webhooksRouter from './routes/webhooks.js';
import outboundRouter from './routes/outbound.js';
import workspacesRouter from './routes/workspaces.js';
import agentsRouter from './routes/agents.js';
import bookingsRouter from './routes/bookings.js';
import formsRouter from './routes/forms.js';
import publicChatRouter from './routes/publicChat.js';
import adminRouter from './routes/admin.js';
import scrapeRouter from './routes/scrape.js';
import { startScheduler } from './services/scheduledTriggers.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/validation.js';

// ES Module dirname equivalent

const app = express();
const PORT = process.env.PORT || 3001;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Fail fast for encryption key setup in non-test environments.
if (NODE_ENV !== 'test') {
  const llmKey = process.env.LLM_KEY_ENCRYPTION_SECRET || '';
  if (llmKey && llmKey.length !== 64) {
    throw new Error('LLM_KEY_ENCRYPTION_SECRET must be 64 hex characters (32 bytes).');
  }

  const channelKey = process.env.CHANNEL_KEY_ENCRYPTION_SECRET || '';
  if (!channelKey) {
    throw new Error(
      'CHANNEL_KEY_ENCRYPTION_SECRET is required. Generate with: openssl rand -hex 32'
    );
  }
  if (channelKey.length !== 64) {
    throw new Error('CHANNEL_KEY_ENCRYPTION_SECRET must be 64 hex characters (32 bytes).');
  }
}

// Security middleware
app.use(helmet());

// CORS configuration
const defaultOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'https://coreply.my',
  'https://www.coreply.my'
].filter(Boolean) as string[];

const envOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(new Set([
  ...defaultOrigins,
  ...envOrigins,
]));
const allowNoOriginSetting = String(process.env.ALLOW_NO_ORIGIN || '').toLowerCase();
const allowNoOrigin =
  allowNoOriginSetting === 'true' ||
  (allowNoOriginSetting !== 'false' && allowedOrigins.includes('http://localhost:5173'));

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) {
      if (allowNoOrigin) return callback(null, true);
      return callback(new Error('Missing origin not allowed'));
    }
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-workspace-id', 'x-agent-id']
}));

// Stripe requires raw body for webhook signature verification
app.use('/api/billing/webhook', express.raw({ type: 'application/json' }));

// Body size limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Trust proxy for rate limiting
app.set('trust proxy', 1);

// Request logging (development only)
if (NODE_ENV === 'development') {
  app.use((req: Request, res: Response, next: NextFunction) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });
}

// Health check endpoints (legacy + API aliases)
const healthHandler = (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: NODE_ENV,
    uptime: process.uptime(),
  });
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);
app.get('/api/healthz', healthHandler);

// API Routes with rate limiting
app.use('/api/gemini', apiLimiter, geminiRouter);
app.use('/api/integrations', apiLimiter, integrationsRouter);
app.use('/api/billing', apiLimiter, billingRouter);
app.use('/api/llm', apiLimiter, llmRouter);
app.use('/api/channels', apiLimiter, channelsRouter);
app.use('/api/voice', apiLimiter, voiceRouter);
app.use('/api/outbound', apiLimiter, outboundRouter);
app.use('/api/workspaces', apiLimiter, workspacesRouter);
app.use('/api/agents', apiLimiter, agentsRouter);
app.use('/api/bookings', apiLimiter, bookingsRouter);
app.use('/api/forms', apiLimiter, formsRouter);
app.use('/api/public', apiLimiter, publicChatRouter);
app.use('/api/admin', apiLimiter, adminRouter);
app.use('/api/scrape', apiLimiter, scrapeRouter);

// Webhook routes (no rate limiting for callbacks)
app.use('/api/webhooks', webhooksRouter);

// Serve frontend static files in production
if (NODE_ENV === 'production') {
  const frontendPath = path.join(__dirname, '../../dist');
  app.use(express.static(frontendPath));
  
  // Fallback to index.html for client-side routing
  app.get('*', (req: Request, res: Response) => {
    // Don't serve index.html for API routes
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API endpoint not found' });
    }
    res.sendFile(path.join(frontendPath, 'index.html'));
  });
}

// 404 handler (before error handler)
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handling middleware (MUST BE LAST)
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log('=================================');
  console.log(`🚀 Coreply Backend Server`);
  console.log(`📍 Environment: ${NODE_ENV}`);
  console.log(`🌐 Port: ${PORT}`);
  console.log(`🔗 Health: http://localhost:${PORT}/health`);
  console.log(`✅ Server started successfully`);
  console.log('=================================');

  // E-5: Start scheduled automation trigger engine
  startScheduler();
});

export default app;
