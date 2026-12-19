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
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getSupabase } from '../lib/supabase.js';
import { UniversalLLMAdapter, chatWithRetry, isOverloadError } from '../adapters/llmAdapter.js';
import { buildAgentSystemPrompt, buildKnowledgeQuery } from '../services/agentPrompt.js';
import { fireAutomationEvent } from '../services/automationEngine.js';
import { sendSlackNotification } from '../services/automationEngine.js';
import { syncBookingToSheets } from '../services/sheetsSync.js';
import { createCalendarEvent } from '../services/googleWorkspace.js';
import { executeFlows } from '../services/flowExecutor.js';
import { availableDays, type WidgetSchedule } from '../services/widgetSchedule.js';
import { widgetInstructions } from '../services/agentPrompt.js';
import { storefrontProducts } from '../services/productContext.js';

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

function normalizePhone(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return digits;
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
  const { data } = await supabase
    .from('agents')
    .select('id, workspace_id, config, status')
    .eq('id', agentId)
    .eq('workspace_id', workspaceId)
    .in('status', ['Live', 'live'])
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

  const baseSystemPrompt = buildAgentSystemPrompt(agentData.config, {
    query: buildKnowledgeQuery(message, conversationHistory),
  });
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
  const systemPrompt = baseSystemPrompt + identityInstruction + widgetInstructions(tools, toolInstruction);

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
    if (isOverloadError(err)) {
      return res.status(503).json({
        error: 'AI provider is over capacity. Please try again in a moment.',
        code: 'AI_PROVIDER_BUSY',
      });
    }
    return res.status(500).json({ error: err.message || 'AI error' });
  }
});

async function calendar(workspace: string, schedule: WidgetSchedule) {
  const dates = Object.keys(availableDays(schedule, []));
  const { data, error } = await getSupabase().from('calendar_events')
    .select('event_date,event_time').eq('workspace_id', workspace)
    .gte('event_date', dates[0]).lte('event_date', dates[dates.length - 1]).limit(1000);
  if (error || !data || data.length >= 1000) throw new Error('Could not load complete calendar');
  return availableDays(schedule, data);
}

router.post('/products', async (req: Request, res: Response) => {
  const parsed = z.object({ workspace_id: z.string().uuid(), agent_id: z.string().uuid(), query: z.string().max(100) }).safeParse(req.body);
  if (!parsed.success) return res.status(422).json({ error: 'Invalid catalog search.' });
  const { workspace_id, agent_id, query } = parsed.data;
  const agent = await resolvePublicAgent(workspace_id, agent_id);
  if (!agent?.config.showProductCards) return res.status(404).json({ error: 'Catalog unavailable.' });
  try {
    const products = await storefrontProducts(workspace_id, query);
    if (!products) return res.status(503).json({ error: 'No store connected.' });
    return res.json({ products });
  } catch (err) {
    console.error('[PublicCatalog] Store lookup failed', err instanceof Error ? err.name : 'Unknown error');
    return res.status(503).json({ error: 'Store unavailable. Please retry.' });
  }
});

router.post('/availability', async (req: Request, res: Response) => {
  const { workspace_id, agent_id } = req.body;
  const agent = await resolvePublicAgent(workspace_id, agent_id);
  if (!agent) return res.status(404).json({ error: 'Agent unavailable' });
  const schedule = agent.config.bookingSchedule;
  if (!schedule) return res.status(422).json({ error: 'Booking hours are not configured.' });
  try {
    return res.json({ dates: await calendar(workspace_id, schedule), timezone: schedule.timezone, minutes: schedule.minutes });
  } catch (error) {
    console.error('[Availability]', error);
    return res.status(503).json({ error: 'Unable to check availability.' });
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
    const agent = agent_id ? await resolvePublicAgent(workspaceId, agent_id) : null;
    if (agent_id && !agent) return res.status(404).json({ error: 'Agent unavailable' });
    const schedule = agent?.config.bookingSchedule;
    if (schedule && !(await calendar(workspaceId, schedule))[date]?.includes(time)) {
      return res.status(409).json({ error: 'That time is unavailable. Choose another slot.' });
    }
    // Conflict check
    const { data: conflict, error: lookupError } = await supabase
      .from('calendar_events')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('event_date', date)
      .eq('event_time', time)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (conflict) {
      return res.status(409).json({
        error: 'Time slot already booked',
        conflict_id: conflict.id,
        suggestion: 'Please choose a different time.',
      });
    }

    const appointmentId = `APT-${randomUUID().slice(0, 8).toUpperCase()}`;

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
      if (calError.code === '23505') return res.status(409).json({ error: 'Slot no longer available.' });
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
      email: email || '', title, timezone: schedule?.timezone || '', direct_sheet_sync: true,
      contact_id: contactId || '',
      contact_name: customer_name,
      phone,
      normalized_phone: normalizedPhone,
      date,
      time,
      location: location || '',
      appointment_id: appointmentId,
      calendar_event_id: calEvent.id,
    }).catch(err => console.error('[PublicBook] automation failed', err.message));

    sendSlackNotification(
      workspaceId,
      `*New Booking* – ${customer_name}\n*Date:* ${date} at ${time}\n*Phone:* ${normalizedPhone}${location ? `\n*Location:* ${location}` : ''}\n*ID:* ${appointmentId}`
    ).catch(() => {});

    syncBookingToSheets(workspaceId, {
      agent_id: agent_id || '', title, timezone: schedule?.timezone || '',
      appointment_id: appointmentId,
      contact_name:   customer_name,
      phone,
      date,
      time,
      location:   location || '',
      created_at: new Date().toISOString(),
    }).catch(err => console.error('[PublicBook] sheet sync failed', err.message));

    createCalendarEvent(workspaceId, {
      title,
      customer: customer_name,
      phone,
      email: email || '',
      date,
      time,
      location: location || '',
      appointmentId,
      timezone: schedule?.timezone || '',
    }).catch(err => console.error('[PublicBook] Google Calendar sync failed', err instanceof Error ? err.message : 'unknown'));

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

  const systemPrompt = buildAgentSystemPrompt(agentData.config, {
    fallbackPrompt: 'You are a helpful voice assistant.',
    query: buildKnowledgeQuery(message, conversationHistory),
  });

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

// ── PUBLIC CONVERSATION HISTORY (server-side writes avoid browser RLS) ─────
router.post('/conversation/start', async (req: Request, res: Response) => {
  const parsed = z.object({
    workspace_id: z.string().min(1),
    agent_id: z.string().optional().nullable(),
    name: z.string().min(1).max(200).default('Guest'),
    email: z.string().email().optional().nullable(),
    phone: z.string().max(50).optional().nullable(),
    address: z.string().max(500).optional().nullable(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(422).json({ error: 'Invalid conversation details' });

  const supabase = getSupabase();
  const { workspace_id, agent_id, name, email, address } = parsed.data;
  const phone = normalizePhone(parsed.data.phone);
  try {
    const { data: workspace } = await supabase.from('workspaces').select('id').eq('id', workspace_id).maybeSingle();
    if (!workspace) return res.status(404).json({ error: 'Workspace not found' });
    if (agent_id) {
      const { data: agent } = await supabase.from('agents').select('id').eq('id', agent_id).eq('workspace_id', workspace_id).in('status', ['Live', 'live']).maybeSingle();
      if (!agent) return res.status(404).json({ error: 'Agent unavailable' });
    }

    let existing: { id: string } | null = null;
    if (phone) {
      const { data } = await supabase.from('inbox_conversations').select('id')
        .eq('workspace_id', workspace_id).eq('phone', phone).order('updated_at', { ascending: false }).limit(1).maybeSingle();
      existing = data;
    }
    if (!existing && email) {
      const { data } = await supabase.from('inbox_conversations').select('id')
        .eq('workspace_id', workspace_id).eq('email', email).order('updated_at', { ascending: false }).limit(1).maybeSingle();
      existing = data;
    }

    let conversationId = existing?.id || '';
    if (conversationId) {
      await supabase.from('inbox_conversations').update({
        contact_name: name,
        ...(phone ? { phone } : {}),
        ...(email ? { email } : {}),
        ...(address ? { location: address } : {}),
        updated_at: new Date().toISOString(),
      }).eq('id', conversationId).eq('workspace_id', workspace_id);
    } else {
      const { data: created, error } = await supabase.from('inbox_conversations').insert([{
        workspace_id,
        agent_id: agent_id || null,
        contact_name: name,
        channel: 'web',
        status: 'New',
        unread: true,
        ...(phone ? { phone } : {}),
        ...(email ? { email } : {}),
        ...(address ? { location: address } : {}),
      }]).select('id').single();
      if (error || !created) {
        console.error('[PublicChat] conversation start failed:', error);
        return res.status(500).json({ error: 'Could not create conversation' });
      }
      conversationId = created.id;
    }

    if (phone || email) {
      let contactId: string | null = null;
      if (phone) {
        const { data } = await supabase.from('contacts').select('id')
          .eq('workspace_id', workspace_id).eq('phone', phone).maybeSingle();
        contactId = data?.id || null;
      }
      if (!contactId && email) {
        const { data } = await supabase.from('contacts').select('id')
          .eq('workspace_id', workspace_id).eq('email', email).maybeSingle();
        contactId = data?.id || null;
      }
      const contactPayload: Record<string, any> = {
        workspace_id,
        name,
        status: 'New',
        last_contacted: new Date().toISOString(),
        tags: ['Web Lead'],
      };
      if (phone) contactPayload.phone = phone;
      if (email) contactPayload.email = email;
      if (address) contactPayload.location = address;
      if (contactId) await supabase.from('contacts').update(contactPayload).eq('id', contactId);
      else await supabase.from('contacts').insert([contactPayload]);
    }

    return res.json({ success: true, conversation_id: conversationId });
  } catch (error) {
    console.error('[PublicChat] conversation start error:', error);
    return res.status(500).json({ error: 'Could not start conversation' });
  }
});

router.post('/conversation/message', async (req: Request, res: Response) => {
  const parsed = z.object({
    workspace_id: z.string().min(1),
    agent_id: z.string().optional().nullable(),
    conversation_id: z.string().min(1),
    role: z.enum(['user', 'agent']),
    content: z.string().min(1).max(10000),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(422).json({ error: 'Invalid message' });

  const supabase = getSupabase();
  const { workspace_id, conversation_id, role, content } = parsed.data;
  try {
    const { data: conversation } = await supabase.from('inbox_conversations').select('id')
      .eq('id', conversation_id).eq('workspace_id', workspace_id).maybeSingle();
    if (!conversation) return res.status(404).json({ error: 'Conversation not found' });

    const { error } = await supabase.from('inbox_messages').insert([{
      conversation_id,
      role,
      content,
      created_at: new Date().toISOString(),
    }]);
    if (error) throw error;

    await supabase.from('inbox_conversations').update({
      last_message_preview: content,
      updated_at: new Date().toISOString(),
      unread: role === 'user',
    }).eq('id', conversation_id).eq('workspace_id', workspace_id);

    return res.json({ success: true });
  } catch (error) {
    console.error('[PublicChat] conversation message error:', error);
    return res.status(500).json({ error: 'Could not save message' });
  }
});

router.post('/conversation/history', async (req: Request, res: Response) => {
  const parsed = z.object({
    workspace_id: z.string().min(1),
    conversation_id: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
    email: z.string().optional().nullable(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(422).json({ error: 'Invalid history request' });

  const supabase = getSupabase();
  const { workspace_id, conversation_id, email } = parsed.data;
  const phone = normalizePhone(parsed.data.phone);
  try {
    let query = supabase.from('inbox_conversations').select('*')
      .eq('workspace_id', workspace_id).order('updated_at', { ascending: false });
    if (conversation_id) query = query.eq('id', conversation_id);
    else if (phone) query = query.eq('phone', phone);
    else if (email) query = query.eq('email', email);
    const { data: conversations } = await query;

    const conversationIds = (conversations || []).map((item: any) => item.id).filter(Boolean);
    let bookings: any[] = [];
    if (conversationIds.length) {
      const { data } = await supabase.from('calendar_events').select('*')
        .eq('workspace_id', workspace_id).in('conversation_id', conversationIds)
        .order('created_at', { ascending: false }).limit(50);
      bookings = data || [];
    } else if (phone) {
      const { data } = await supabase.from('calendar_events').select('*')
        .eq('workspace_id', workspace_id).eq('customer_phone', phone)
        .order('created_at', { ascending: false }).limit(50);
      bookings = data || [];
    }

    return res.json({ success: true, conversations: conversations || [], bookings });
  } catch (error) {
    console.error('[PublicChat] conversation history error:', error);
    return res.status(500).json({ error: 'Could not load history' });
  }
});

router.post('/conversation/messages', async (req: Request, res: Response) => {
  const parsed = z.object({
    workspace_id: z.string().min(1),
    conversation_id: z.string().min(1),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(422).json({ error: 'Invalid conversation request' });

  const supabase = getSupabase();
  try {
    const { data: conversation } = await supabase.from('inbox_conversations').select('id')
      .eq('id', parsed.data.conversation_id).eq('workspace_id', parsed.data.workspace_id).maybeSingle();
    if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
    const { data: messages } = await supabase.from('inbox_messages').select('*')
      .eq('conversation_id', parsed.data.conversation_id).order('created_at', { ascending: true }).limit(100);
    return res.json({ success: true, messages: messages || [] });
  } catch (error) {
    console.error('[PublicChat] conversation messages error:', error);
    return res.status(500).json({ error: 'Could not load messages' });
  }
});

export default router;
