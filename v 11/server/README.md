# Coreply Backend API

Express.js backend server that provides a secure proxy for Gemini AI API calls.

## 🚀 Quick Start

### Development

```bash
# Install dependencies
npm install

# Create .env file from template
cp .env.example .env

# Add your Gemini API key to .env
# GEMINI_API_KEY=your_key_here

# Start development server
npm run dev
```

Server will run on http://localhost:3001

### Production Build

```bash
# Build TypeScript
npm run build

# Start production server
npm start
```

## 📁 Project Structure

```
server/
├── index.ts              # Main Express server
├── routes/
│   └── gemini.ts         # Gemini API proxy routes
├── package.json          # Backend dependencies
├── tsconfig.json         # TypeScript configuration
├── .env.example          # Environment variables template
└── README.md             # This file
```

## 🔌 API Endpoints

### Health Check
```
GET /health
GET /api/health
GET /api/healthz
Response: { status: 'ok', timestamp: '...', uptime: 123 }
```

### Gemini Status
```
GET /api/gemini/status
Response: { configured: true, ready: true }
```

### Create Session (Placeholder)
```
POST /api/gemini/session
Body: { modelName: 'gemini-2.5-flash', config: {...} }
```

### Chat (Placeholder)
```
POST /api/gemini/chat
Body: { message: 'Hello', conversationHistory: [...] }
```

## 🔐 Environment Variables

Required variables in `.env`:

- `GEMINI_API_KEY` - Your Gemini API key
- `PORT` - Server port (default: 3001)
- `NODE_ENV` - Environment (development/production)
- `FRONTEND_URL` - Frontend URL for CORS

## 🌐 CORS Configuration

Automatically allows:
- `http://localhost:5173` (development)
- `https://coreply.my` (production)
- Custom frontend URL from environment

## 📦 Deployment

Backend is deployed alongside frontend on Hostinger.

See main project README for deployment instructions.

## 🔒 Security

- API keys stored in environment variables only
- Never committed to Git
- CORS protection enabled
- Rate limiting handled
- Error messages sanitized in production
