# 👥 User Guide - How to Configure Your AI Chatbot

Welcome to Coreply! This guide explains how to configure your AI chatbot with your own API keys and messaging channels.

---

## 🎯 Overview

You have **complete control** over:
- Which AI model powers your chatbot (OpenAI, Google Gemini, Claude, etc.)
- Which messaging channels you use (WhatsApp, Facebook, Instagram, SMS)
- All your API credentials - **we never store them in plain text**

**You pay directly to the API providers** - not to us. We charge one flat fee of **$99/month** for the software platform.

---

## 🤖 Step 1: Configure Your AI Model

### What You Need
- An API key from your chosen LLM provider
- (Optional) Specific model preference

### Supported AI Providers

**OpenAI** (Most Popular)
- Cost: Pay-as-you-go ($0.003-0.02 per 1K tokens)
- Models: GPT-4, GPT-4T, GPT-3.5
- Get key: https://platform.openai.com/api-keys

**Google Gemini**
- Cost: Free tier + Pay-as-you-go
- Models: Gemini 2.0 Flash, Gemini Pro
- Get key: https://aistudio.google.com/app/apikey

**Anthropic Claude**
- Cost: Pay-as-you-go
- Models: Claude 3.5 Sonnet, Opus, Haiku
- Get key: https://console.anthropic.com

**Other Options**
- Groq (Fast & cheap)
- Mistral AI (European-hosted)
- OpenRouter (Access to 100+ models)

### How to Configure

1. In Coreply dashboard, go to **Settings → AI Model**
2. Select your preferred AI provider
3. Enter your API key
4. Click **"Validate"** - we'll test it
5. Select your preferred model
6. Click **"Save"**

That's it! Your chatbot will now use your AI model.

---

## 📱 Step 2: Configure Messaging Channels

### What You Need
- Credentials for each channel you want to use
- A way to define your business phone number or page ID

### Supporting WhatsApp? You Have 4 Options

#### Option A: Meta WhatsApp Business API (Recommended)
- **Cost**: You pay Meta directly ($0.005-0.04 per message)
- **Setup Time**: 10-15 minutes
- **Go to**: https://www.whatsapp.com/business/api
- **You'll get**:
  - Access Token
  - Phone Number ID
  - Business Account ID
  - Webhook Verify Token

#### Option B: Twilio WhatsApp
- **Cost**: You pay Twilio directly (similar pricing)
- **Setup Time**: 5 minutes
- **Go to**: https://console.twilio.com
- **You'll get**:
  - Account SID
  - Auth Token
  - WhatsApp Phone Number

#### Option C: 360Dialog
- **Cost**: Enterprise pricing
- **Setup Time**: 15 minutes
- **Go to**: https://www.360dialog.com

#### Option D: MessageBird
- **Cost**: Enterprise pricing
- **Setup Time**: 15 minutes
- **Go to**: https://www.messagebird.com

### Supporting Facebook Messenger?

1. Go to **Facebook Developers** → Create App
2. Add Messenger Product
3. Get: Page Access Token, App ID, App Secret
4. In Coreply: Settings → Channels → Facebook
5. Paste credentials and save

### Supporting Instagram?

1. Go to **Instagram Business Account** → Settings
2. Get: Instagram Account ID
3. Use same credentials as Facebook (same underlying API)
4. In Coreply: Settings → Channels → Instagram

### Supporting SMS (Text Messages)?

1. Go to **Twilio Console**
2. Get: Account SID, Auth Token, Phone Number
3. In Coreply: Settings → Channels → Twilio SMS
4. Paste credentials and save

---

## 📞 Step 3: Configure Voice Calling (Optional)

### Make AI-Powered Phone Calls

**You can let customers call your business and talk to AI!**

### Supported Providers

**Twilio Voice** (Available Now)
- Cost: $0.013-0.09 per minute (you pay Twilio)
- Features: Inbound/outbound calls, recording, transcription
- Go to: https://console.twilio.com

**Coming Soon**: Bland AI, Vapi, Retell AI

### How to Setup Twilio Voice

1. Go to https://console.twilio.com
2. Create Voice Application
3. Get: Account SID, Auth Token, Phone Number, TwiML App SID
4. In Coreply: Settings → Voice → Twilio
5. Paste credentials
6. Set your greeting message (what AI says when customer calls)
7. Set system prompt (how AI should behave)
8. Save

---

## 🔐 Security & Privacy

### How We Keep Your Credentials Safe

1. **AES-256-GCM Encryption** - Military-grade encryption
   - Your API keys are encrypted the moment they enter our system
   - We use a randomly generated IV (Initialization Vector) for each encryption
   - We use an authentication tag to prevent tampering

2. **Never Stored in Plain Text**
   - Your API keys are NEVER shown in logs
   - Your API keys are NEVER visible in the database
   - Your API keys are NEVER sent over unencrypted connections (HTTPS only)

3. **Decrypted Only When Needed**
   - Keys are decrypted only in memory during API calls
   - Decrypted keys are immediately discarded after use
   - No cache, no persistence

4. **Row-Level Security**
   - Your credentials are isolated by workspace
   - Other users cannot see your credentials
   - Even if our database is exposed, encrypted keys are useless without the decryption secret

5. **You Control Everything**
   - You can delete any configuration anytime
   - You can rotate API keys by re-entering them
   - You have a complete audit trail of changes

### What We DON'T See

- ❌ Your OpenAI API key
- ❌ Your Gemini API key
- ❌ Your Twilio credentials
- ❌ Your WhatsApp Business API token
- ❌ Your Facebook page token
- ❌ Any API responses from your providers

### What We DO See

- ✅ Metadata about your configurations (which providers you use)
- ✅ Message counts and timestamps
- ✅ Conversation summaries (if AI generates them)
- ✅ Webhook verification status

---

## ✅ Verification & Testing

### Test Your LLM Configuration

1. Go to Settings → AI Model
2. Click **"Validate"** button
3. We'll send a test request to your API provider
4. You'll see: "✅ Key is valid and working" or error message

### Test Your Messaging Channel

1. Go to Settings → Channels
2. Click **"Validate"** button for any channel
3. We'll verify the credentials with the provider
4. You'll see the result

### Send a Test Message

1. Go to Inbox or Conversations
2. Select a contact
3. Type a message
4. Click Send
5. Message should appear in the channel you configured

---

## 📊 Monitoring & Costs

### Where to See Your Costs

**OpenAI**
- Go to: https://platform.openai.com/account/usage/overview
- See: Tokens used, cost per API call

**Google Gemini**
- Go to: https://console.cloud.google.com/billing
- See: API usage and costs

**Twilio**
- Go to: https://console.twilio.com/billing
- See: Messages sent, voice minutes, costs

**Facebook/WhatsApp**
- Go to: Your Facebook Business Manager
- See: Messages sent, costs

### In Coreply Dashboard

We show you:
- Number of messages sent per channel
- Voice calls made and duration
- AI tokens used (approximate)
- Conversation history

---

## 🚨 Common Issues & Solutions

### "API Key Invalid or Expired"
**Solution**: 
1. Go to your API provider's dashboard
2. Generate a new key
3. Copy the entire key (avoid extra spaces)
4. Paste in Coreply
5. Click Validate

### "Webhook URL Verification Failed"
**Solution**:
1. Copy the webhook URL from Coreply
2. Go to your provider's settings (WhatsApp, Facebook, etc.)
3. Paste the URL in webhook settings
4. Paste the verify token token (we provide this)
5. Test/verify in provider dashboard
6. Come back to Coreply and it should show ✅ verified

### "Credentials Deleted or Missing"
**Solution**:
1. You may have accidentally deleted the configuration
2. Go back to Settings → [Channel]
3. Re-enter your credentials
4. Click Save

### "Messages Not Being Sent"
**Solution**:
1. Check if channel configuration shows ✅ Active
2. Test with Validate button
3. Check if you have available balance in your API provider account
4. Check if webhook URL is verified (for incoming messages)

---

## 💡 Pro Tips

### Tip 1: Use Multiple LLMs
Configure multiple LLMs and switch between them to compare:
- Response quality
- Cost differences
- Speed

### Tip 2: Multiple Channels for Redundancy
If WhatsApp Business Api fails, fall back to Twilio WhatsApp

### Tip 3: Monitor API Costs Regularly
Check your provider dashboard weekly to catch unexpected usage

### Tip 4: Use System Prompt Effectively
Your system prompt defines how the AI behaves. Examples:

```
"You are a helpful customer service agent for a pizza restaurant. 
Keep responses short (under 2 sentences). 
Always offer to take orders."
```

```
"You are an HR assistant for TechCorp. 
Help employees with benefits, PTO, payroll questions. 
For policy questions, direct them to hr@techcorp.com"
```

### Tip 5: Set Escalation Rules
Define when conversations should be escalated to a human agent based on keywords like "refund", "complaint", "urgent"

---

## 📞 Support

### Having Issues?

**For Coreply Platform Issues**:
- Email: support@coreply.my
- Include: Screenshot, your workspace ID, error message

**For API Provider Issues**:
- Contact your provider's support directly
- We can't help troubleshoot their systems

**For Security Concerns**:
- Email: security@coreply.my (confidential)

---

## 🎓 Learn More

- [OpenAI API Docs](https://platform.openai.com/docs)
- [Google Gemini Docs](https://ai.google.dev)
- [WhatsApp Business API](https://developers.facebook.com/docs/whatsapp)
- [Twilio Docs](https://www.twilio.com/docs)
- [Facebook Messenger](https://developers.facebook.com/docs/messenger-platform)

---

**Ready to get started?** 

1. ✅ Pick your AI model
2. ✅ Get your API key (free tier available for most providers!)
3. ✅ Configure in Coreply
4. ✅ Set up your messaging channels
5. ✅ Start handling customer conversations with AI!

Welcome aboard! 🚀
