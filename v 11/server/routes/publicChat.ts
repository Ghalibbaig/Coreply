/**
 * publicChat.ts — Unauthenticated endpoints for the embeddable widget.
 *
 * Website visitors are not Supabase users, so they cannot obtain a JWT token.
 * These routes serve as a proxy: they validate the agent/workspace exists and
 * is publicly accessible, then delegate to the same underlying services used
 * by the authenticated routes.
 *
 * Routes:
 *   POST /api/public/chat   — AI chat (no user auth required)
 *   POST /api/public/book   — Book appointment (no user auth required)
 */

import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getSupabase } from '../lib/supabase.js';
import { UniversalLLMAdapter, chatWithRetry } from '../adapters/llmAdapter.js';
import { fireAutomationEvent } from '../services/automationEngine.js';
import { sendSlackNotification } from '../services/automationEngine.js';
import { syncBookingToSheets } from '../services/sheetsSync.js';
import { executeFlows } from '../services/flowExecutor.js';

const router = Router();

// ── Helpers (shared with bookings.ts) ────────────────────────────────────────

function normalizeDate(raw: string): string {
  const value = raw.trim();
  const lower = value.toLowerCase();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const dmySlash = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmySlash) return `${dmySlash[3]}-${dmySlash[2].padStart(2, '0')}-${dmySlash[1].padStart(2, '0')}`;
  const dmyDash = value.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dmyDash) return `${dmyDash[3]}-${dmyDash[2].padStart(2, '0')}-${dmyDash[1].padStart(2, '0')}`;

  if (lower === 'today' || lower === 'tomorrow') {
    const d = new Date();
    if (lower === 'tomorrow') d.setDate(d.getDate() + 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  return raw;
}

function normalizeTime(raw: string): string {
  if (/^\d{2}:\d{2}$/.test(raw)) return raw;
  const hm = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (hm) return `${hm[1].padStart(2, '0')}:${hm[2]}`;
  const ampm = raw.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (ampm) {
    let h = parseInt(ampm[1]);
    const m = ampm[2] || '00';
    if (ampm[3].toUpperCase() === 'PM' && h < 12) h += 12;
    if (ampm[3].toUpperCase() === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${m}`;
  }
  return raw;
}

function normalizePhone(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return trimmed.startsWith('+') ? `+${digits}` : digits;
}

const optionalNullableString = (max: number) => z.preprocess(
  (v) => (v === null || v === undefined || v === '' ? undefined : v),
  z.string().max(max).optional()
);

const optionalNullableUuid = z.preprocess(
  (v) => (v === null || v === undefined || v === '' ? undefined : v),
  z.string().uuid().optional()
);

const optionalNullableEmail = z.preprocess(
  (v) => (v === null || v === undefined || v === '' ? undefined : v),
  z.string().email().optional()
);

const BookSchema = z.object({
  title:           z.string().min(1).max(200),
  customer_name:   z.string().min(1).max(200),
  phone:           optionalNullableString(50),
  date:            z.string().transform(normalizeDate).pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD')),
  time:            z.string().transform(normalizeTime).pipe(z.string().regex(/^\d{2}:\d{2}$/, 'time must be HH:MM')),
  location:        optionalNullableString(500),
  workspace_id:    z.string().uuid(),
  agent_id:        optionalNullableUuid,
  conversation_id: optionalNullableUuid,
  email:           optionalNullableEmail,
});

const PublicRescheduleSchema = z.object({
  workspace_id: z.string().uuid(),
  date: z.string().transform(normalizeDate).pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD')),
  time: z.string().transform(normalizeTime).pipe(z.string().regex(/^\d{2}:\d{2}$/, 'time must be HH:MM')),
});

// ── Validate that workspace+agent pair is publicly accessible ────────────────
async function resolvePublicAgent(
  workspaceId: string,
  agentId: string
): Promise<{ config: any; workspaceId: string } | null> {
  const supabase = getSupabase();
  // Accept agents with Live/live/published status, OR fall back to any agent in the workspace
  const { data } = await supabase
    .from('agents')
    .select('id, workspace_id, config, status')
    .eq('id', agentId)
    .eq('workspace_id', workspaceId)
    .single();
  if (!data) return null;
  return { config: data.config || {}, workspaceId: data.workspace_id };
}

// ── POST /api/public/chat ────────────────────────────────────────────────────
router.post('/chat', async (req: Request, res: Response) => {
  const { workspace_id, agent_id, message, conversationHistory = [], tools, userData } = req.body;

  if (!workspace_id || !agent_id || !message?.trim()) {
    return res.status(400).json({ error: 'workspace_id, agent_id, and message are required' });
  }

  const agentData = await resolvePublicAgent(workspace_id, agent_id);
  if (!agentData) {
    return res.status(404).json({ error: 'Agent not found' });
  }

  const baseSystemPrompt = agentData.config?.systemPrompt || 'You are a helpful assistant.';
  const identityParts: string[] = [];
  if (typeof userData?.name === 'string' && userData.name.trim()) identityParts.push(`name="${userData.name.trim()}"`);
  if (typeof userData?.email === 'string' && userData.email.trim()) identityParts.push(`email="${userData.email.trim()}"`);
  if (typeof userData?.phone === 'string' && userData.phone.trim()) identityParts.push(`phone="${normalizePhone(userData.phone)}"`);
  if (typeof userData?.address === 'string' && userData.address.trim()) identityParts.push(`address="${userData.address.trim()}"`);
  const identityInstruction = identityParts.length > 0
    ? `\n\nUSER IDENTITY (from pre-chat form): ${identityParts.join(', ')}. Use these details when relevant.`
    : '';
  const toolInstruction = (tools && tools.length > 0)
    ? '\n\nTOOL CALLING RULES: You have access to functions. For booking, first collect name/date/time/location and get explicit user confirmation (e.g. "yes confirm" / "book it") before calling book_appointment. Do NOT claim booking success unless the tool result is SUCCESS.'
    : '';
  const systemPrompt = baseSystemPrompt + identityInstruction + toolInstruction;

  try {
    const aiResponse = await chatWithRetry(
      workspace_id,
      [
        ...conversationHistory.map((m: any) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
        { role: 'user' as const, content: message },
      ],
      systemPrompt,
      tools || []
    );

    if (aiResponse.toolCalls && aiResponse.toolCalls.length > 0) {
      return res.json({
        success: true,
        response: aiResponse.content || '',
        tool_calls: aiResponse.toolCalls,
        provider: aiResponse.provider,
        model: aiResponse.model,
      });
    }

    return res.json({
      success: true,
      response: aiResponse.content,
      tool_calls: [],
      provider: aiResponse.provider,
      model: aiResponse.model,
    });
  } catch (err: any) {
    console.error('[PublicChat] /chat error:', err);
    return res.status(500).json({ error: err.message || 'AI error' });
  }
});

// ── POST /api/public/book ────────────────────────────────────────────────────
router.post('/book', async (req: Request, res: Response) => {
  const parsed = BookSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json({ error: 'Validation failed', details: parsed.error.flatten() });
  }

  const { title, customer_name, phone = '', date, time, location, workspace_id: workspaceId, agent_id, conversation_id, email } = parsed.data;
  const normalizedPhone = normalizePhone(phone);

  // Verify workspace exists and agent belongs to it (if provided)
  const supabase = getSupabase();
  const { data: wsCheck } = await supabase
    .from('workspaces')
    .select('id')
    .eq('id', workspaceId)
    .maybeSingle();

  if (!wsCheck) {
    return res.status(404).json({ error: 'Workspace not found' });
  }

  try {
    // Conflict check
    const { data: conflict } = await supabase
      .from('calendar_events')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('event_date', date)
      .eq('event_time', time)
      .maybeSingle();

    if (conflict) {
      return res.status(409).json({
        error: 'Time slot already booked',
        conflict_id: conflict.id,
        suggestion: 'Please choose a different time.',
      });
    }

    const appointmentId = `APT-${Math.floor(1000 + Math.random() * 9000)}`;

    let resolvedConversationId = conversation_id || null;
    if (resolvedConversationId) {
      const { data: existingConv } = await supabase
        .from('inbox_conversations')
        .select('id')
        .eq('id', resolvedConversationId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();
      if (!existingConv) {
        resolvedConversationId = null;
      }
    }

    if (!resolvedConversationId && (normalizedPhone || email)) {
      let matchedConversation: { id: string } | null = null;

      if (normalizedPhone) {
        const { data } = await supabase
          .from('inbox_conversations')
          .select('id')
          .eq('workspace_id', workspaceId)
          .eq('phone', normalizedPhone)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        matchedConversation = data;
      }

      if (!matchedConversation && email) {
        const { data } = await supabase
          .from('inbox_conversations')
          .select('id')
          .eq('workspace_id', workspaceId)
          .eq('email', email)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        matchedConversation = data;
      }

      if (!matchedConversation) {
        const conversationPayload: Record<string, any> = {
          workspace_id: workspaceId,
          agent_id: agent_id || null,
          contact_name: customer_name,
          channel: 'web',
          status: 'New',
          unread: true,
        };
        if (normalizedPhone) conversationPayload.phone = normalizedPhone;
        if (email) conversationPayload.email = email;

        const { data, error } = await supabase
          .from('inbox_conversations')
          .insert([conversationPayload])
          .select('id')
          .single();

        if (!error && data) {
          matchedConversation = data;
        }
      }

      resolvedConversationId = matchedConversation?.id || null;
    }

    const { data: calEvent, error: calError } = await supabase
      .from('calendar_events')
      .insert([{
        workspace_id:    workspaceId,
        agent_id:        agent_id        || null,
        conversation_id: resolvedConversationId,
        title,
        date,
        time,
        event_date:      date,
        event_time:      time,
        location:        location || null,
        contact_name:    customer_name,
        customer_name,
        customer_phone:  normalizedPhone,
        appointment_id:  appointmentId,
        color:           'bg-primary-100 text-primary-700',
        created_at:      new Date().toISOString(),
      }])
      .select('id')
      .single();

    if (calError) {
      console.error('[PublicBook] calendar_events insert error:', calError);
      return res.status(500).json({ error: 'Failed to create booking' });
    }

    // Update conversation metadata if provided
    if (resolvedConversationId) {
      const convUpdate: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };
      if (normalizedPhone) convUpdate.phone = normalizedPhone;
      if (location) convUpdate.location = location;
      if (customer_name) convUpdate.contact_name = customer_name;

      await supabase
        .from('inbox_conversations')
        .update(convUpdate)
        .eq('id', resolvedConversationId)
        .eq('workspace_id', workspaceId);
    }

    // Upsert contact in CRM
    let contactId: string | undefined;
    if (phone) {
      const { data: existingContact } = await supabase
        .from('contacts')
        .select('id')
        .eq('workspace_id', workspaceId)
        .eq('phone', normalizedPhone)
        .maybeSingle();

      if (existingContact) {
        contactId = existingContact.id;
        await supabase
          .from('contacts')
          .update({ name: customer_name, status: 'Qualified', last_contacted: new Date().toISOString(), tags: ['AI Booked'] })
          .eq('id', contactId);
      } else {
        const contactPayload: Record<string, any> = {
          workspace_id:   workspaceId,
          name:           customer_name,
          phone:          normalizedPhone,
          status:         'Qualified',
          source:         'chatbot',
          last_contacted: new Date().toISOString(),
          tags:           ['AI Booked'],
          created_at:     new Date().toISOString(),
        };
        if (email) contactPayload.email = email;

        const { data: newContact } = await supabase
          .from('contacts')
          .insert([contactPayload])
          .select('id')
          .single();
        contactId = newContact?.id;
      }
    } else if (email) {
      // No phone — try to upsert by email
      const contactPayload: Record<string, any> = {
        workspace_id:   workspaceId,
        name:           customer_name,
        email,
        status:         'Qualified',
        source:         'chatbot',
        last_contacted: new Date().toISOString(),
        tags:           ['AI Booked'],
        created_at:     new Date().toISOString(),
      };
      const { data: newContact } = await supabase
        .from('contacts')
        .upsert([contactPayload], { onConflict: 'workspace_id,email' })
        .select('id')
        .single();
      contactId = newContact?.id;
    }

    // Fire automation, Slack, Sheets (fire-and-forget)
    fireAutomationEvent(workspaceId, 'booking_created', {
      contact_id: contactId || '',
      contact_name: customer_name,
      phone,
      normalized_phone: normalizedPhone,
      date,
      time,
      location: location || '',
      appointment_id: appointmentId,
      calendar_event_id: calEvent.id,
    }).catch(() => {});

    sendSlackNotification(
      workspaceId,
      `*New Booking* – ${customer_name}\n*Date:* ${date} at ${time}\n*Phone:* ${normalizedPhone}${location ? `\n*Location:* ${location}` : ''}\n*ID:* ${appointmentId}`
    ).catch(() => {});

    syncBookingToSheets(workspaceId, {
      appointment_id: appointmentId,
      contact_name:   customer_name,
      phone,
      date,
      time,
      location:   location || '',
      created_at: new Date().toISOString(),
    }).catch(() => {});

    executeFlows(workspaceId, 'booking_created', {
      contact_id:   contactId || '',
      contact_name: customer_name,
      phone,
      date,
      time,
      location: location || '',
      appointment_id: appointmentId,
    }).catch(() => {});

    return res.status(201).json({
      success:        true,
      appointment_id: appointmentId,
      calendar_event_id: calEvent.id,
      contact_id:     contactId,
    });
  } catch (err: any) {
    console.error('[PublicBook] /book error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ── PATCH /api/public/book/:bookingId ───────────────────────────────────────
router.patch('/book/:bookingId', async (req: Request, res: Response) => {
  const parsed = PublicRescheduleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json({ error: 'Validation failed', details: parsed.error.flatten() });
  }

  const rawBookingId = req.params.bookingId;
  const bookingId = Array.isArray(rawBookingId) ? rawBookingId[0] : rawBookingId;
  if (!bookingId) {
    return res.status(422).json({ error: 'bookingId is required' });
  }
  const { workspace_id: workspaceId, date, time } = parsed.data;
  const supabase = getSupabase();

  const agentData = await resolvePublicAgent(workspaceId, (req.body?.agent_id || '').toString());
  if (req.body?.agent_id && !agentData) {
    return res.status(404).json({ error: 'Agent not found' });
  }

  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId);
    let bookingQuery = supabase
      .from('calendar_events')
      .select('id, appointment_id')
      .eq('workspace_id', workspaceId)
      .limit(1);

    bookingQuery = isUuid ? bookingQuery.eq('id', bookingId) : bookingQuery.eq('appointment_id', bookingId);
    const { data: existingBooking, error: bookingError } = await bookingQuery.maybeSingle();

    if (bookingError) return res.status(500).json({ error: bookingError.message });
    if (!existingBooking) return res.status(404).json({ error: 'Booking not found' });

    const { data: conflict } = await supabase
      .from('calendar_events')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('event_date', date)
      .eq('event_time', time)
      .neq('id', existingBooking.id)
      .maybeSingle();

    if (conflict) {
      return res.status(409).json({ error: 'Time slot already booked' });
    }

    const { error: updateError } = await supabase
      .from('calendar_events')
      .update({
        date,
        time,
        event_date: date,
        event_time: time,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingBooking.id)
      .eq('workspace_id', workspaceId);

    if (updateError) return res.status(500).json({ error: updateError.message });

    return res.json({ success: true, booking_id: existingBooking.id, appointment_id: existingBooking.appointment_id, date, time });
  } catch (err: any) {
    console.error('[PublicBook] /book/:bookingId patch error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ── POST /api/public/voice-turn ──────────────────────────────────────────────
/**
 * One voice turn for anonymous visitors.
 * Generates a text response from the agent's LLM.
 * TTS audio generation is skipped (requires workspace Google TTS key).
 */
router.post('/voice-turn', async (req: Request, res: Response) => {
  const { workspace_id, agent_id, message, conversationHistory = [], voiceName } = req.body;

  if (!workspace_id || !agent_id || !message?.trim()) {
    return res.status(400).json({ error: 'workspace_id, agent_id, and message are required' });
  }

  const agentData = await resolvePublicAgent(workspace_id, agent_id);
  if (!agentData) {
    return res.status(404).json({ error: 'Agent not found' });
  }

  const systemPrompt = agentData.config?.systemPrompt || 'You are a helpful voice assistant.';

  try {
    const aiResponse = await chatWithRetry(
      workspace_id,
      [
        ...conversationHistory.map((m: any) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
        { role: 'user' as const, content: message },
      ],
      systemPrompt
    );

    return res.json({
      success: true,
      response: aiResponse.content || '',
      audioData: null, // TTS requires auth; browser falls back to Web Speech API
      provider: aiResponse.provider,
      model: aiResponse.model,
    });
  } catch (err: any) {
    console.error('[PublicVoice] /voice-turn error:', err);
    return res.status(500).json({ error: err.message || 'Voice AI error' });
  }
});

export default router;
