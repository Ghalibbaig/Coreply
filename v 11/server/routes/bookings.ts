/**
 * bookings.ts — Secure server-side booking endpoint.
 *
 * Moves the book_appointment tool execution from the browser (C-2) to the
 * server, adding calendar conflict detection (C-3) and Google Calendar
 * webhook dispatch (C-4).
 *
 * Public routes:
 *   POST /api/bookings/book          — AI tool call handler (requires auth)
 *   GET  /api/bookings/slots         — Available time slots (requires auth)
 *   GET  /api/bookings               — List workspace bookings (requires auth)
 */

import { Router, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getSupabase } from '../lib/supabase.js';
import { verifyAuth } from '../middleware/auth.js';
import { fireAutomationEvent } from '../services/automationEngine.js';
import { sendSlackNotification } from '../services/automationEngine.js';
import { syncBookingToSheets } from '../services/sheetsSync.js';
import { createCalendarEvent } from '../services/googleWorkspace.js';
import { executeFlows } from '../services/flowExecutor.js';

const router = Router();

// ── Validation schema ────────────────────────────────────────────────────────

/** Normalize date strings from AI: accepts YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY */
function normalizeDate(raw: string): string {
  const value = raw.trim();
  const lower = value.toLowerCase();
  // Already correct format
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  // DD/MM/YYYY or D/M/YYYY
  const dmySlash = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmySlash) return `${dmySlash[3]}-${dmySlash[2].padStart(2,'0')}-${dmySlash[1].padStart(2,'0')}`;
  // DD-MM-YYYY
  const dmyDash = value.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dmyDash) return `${dmyDash[3]}-${dmyDash[2].padStart(2,'0')}-${dmyDash[1].padStart(2,'0')}`;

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

/** Normalize time: accepts HH:MM, H:MM AM/PM */
function normalizeTime(raw: string): string {
  if (/^\d{2}:\d{2}$/.test(raw)) return raw;
  const hm = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (hm) return `${hm[1].padStart(2,'0')}:${hm[2]}`;
  // 12-hour AM/PM
  const ampm = raw.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (ampm) {
    let h = parseInt(ampm[1]);
    const m = ampm[2] || '00';
    if (ampm[3].toUpperCase() === 'PM' && h < 12) h += 12;
    if (ampm[3].toUpperCase() === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2,'0')}:${m}`;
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
  title:         z.string().min(1).max(200),
  customer_name: z.string().min(1).max(200),
  phone:         optionalNullableString(50),
  date:          z.string().transform(normalizeDate).pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD')),
  time:          z.string().transform(normalizeTime).pipe(z.string().regex(/^\d{2}:\d{2}$/, 'time must be HH:MM')),
  location:      optionalNullableString(500),
  agent_id:      optionalNullableUuid,
  conversation_id: optionalNullableUuid,
  email:         optionalNullableEmail,
});

const RescheduleSchema = z.object({
  date: z.string().transform(normalizeDate).pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD')),
  time: z.string().transform(normalizeTime).pipe(z.string().regex(/^\d{2}:\d{2}$/, 'time must be HH:MM')),
});

// ── POST /api/bookings/book ──────────────────────────────────────────────────
/**
 * Creates a booking in calendar_events.
 * - Checks for conflicts at the requested date+time (C-3).
 * - Fires Google Calendar webhook if configured (C-4).
 * - Upserts contact in CRM and fires booking_created automation (H-1).
 */
router.post('/book', verifyAuth, async (req: Request, res: Response) => {
  const workspaceId = req.workspace_id;
  if (!workspaceId) {
    return res.status(400).json({ error: 'Workspace ID required' });
  }

  const parsed = BookSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json({ error: 'Validation failed', details: parsed.error.flatten() });
  }

  const { title, customer_name, phone = '', date, time, location, agent_id, conversation_id, email } = parsed.data;
  const normalizedPhone = normalizePhone(phone);
  const supabase = getSupabase();

  try {
    // ── C-3: Check for existing booking at same workspace + date + time ────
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

    // ── Insert calendar event ───────────────────────────────────────────────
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
      console.error('[Bookings] calendar_events insert error:', calError);
      return res.status(500).json({ error: 'Failed to create booking' });
    }

    // ── Update conversation metadata if provided ────────────────────────────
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

    // ── Upsert contact in CRM ───────────────────────────────────────────────
    let contactId: string | undefined;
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

    // ── C-4: Fire Google Calendar webhook if channel configured ────────────
    const { data: gcalConfig } = await supabase
      .from('workspace_channel_configs')
      .select('config')
      .eq('workspace_id', workspaceId)
      .eq('channel_type', 'google_calendar')
      .maybeSingle();

    if (gcalConfig?.config?.webhookUrl) {
      fetch(gcalConfig.config.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event:    'booking_created',
          title,
          customer: customer_name,
          phone,
          date,
          time,
          location: location || '',
          appointment_id: appointmentId,
        }),
      }).catch(err => console.error('[Bookings] Google Calendar webhook failed:', err.message));
    }

    createCalendarEvent(workspaceId, {
      title,
      customer: customer_name,
      phone,
      email: email || '',
      date,
      time,
      location: location || '',
      appointmentId,
    }).catch(err => console.error('[Bookings] Google Calendar event failed:', err instanceof Error ? err.message : 'unknown'));

    // ── H-1: Fire automation event ─────────────────────────────────────────
    await fireAutomationEvent(workspaceId, 'booking_created', {
      email: email || '', title, direct_sheet_sync: true,
      contact_id:   contactId || '',
      contact_name: customer_name,
      phone,
      normalized_phone: normalizedPhone,
      date,
      time,
      location:     location || '',
      appointment_id: appointmentId,
      calendar_event_id: calEvent.id,
    });

    // ── M-1: Sync booking to Google Sheets (fire-and-forget) ──────────────────────
    syncBookingToSheets(workspaceId, {
      agent_id: agent_id || '', title,
      appointment_id: appointmentId,
      contact_name:   customer_name,
          phone: normalizedPhone,
      date,
      time,
      location:   location || '',
      created_at: new Date().toISOString(),
    }).catch(err => console.error('[Bookings] sheetsSync failed:', err.message));

    // ── M-3: Slack notification (fire-and-forget) ──────────────────────────────
    sendSlackNotification(
      workspaceId,
      `*New Booking* – ${customer_name}\n*Date:* ${date} at ${time}*Phone:* ${phone}${location ? `\n*Location:* ${location}` : ''}\n*ID:* ${appointmentId}`
    ).catch(err => console.error('[Bookings] Slack notify failed:', err.message));

    // E-2: Execute any matching visual flows (fire-and-forget)
    executeFlows(workspaceId, 'booking_created', {
      contact_id:   contactId || '',
      contact_name: customer_name,
      phone: normalizedPhone,
      date,
      time,
      location:     location || '',
      appointment_id: appointmentId,
    }).catch(() => {});

    return res.status(201).json({
      success:        true,
      appointment_id: appointmentId,
      calendar_event_id: calEvent.id,
      contact_id:     contactId,
    });
  } catch (err: any) {
    console.error('[Bookings] /book error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ── PATCH /api/bookings/book/:bookingId ─────────────────────────────────────
router.patch('/book/:bookingId', verifyAuth, async (req: Request, res: Response) => {
  const workspaceId = req.workspace_id;
  if (!workspaceId) {
    return res.status(400).json({ error: 'Workspace ID required' });
  }

  const parsed = RescheduleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json({ error: 'Validation failed', details: parsed.error.flatten() });
  }

  const rawBookingId = req.params.bookingId;
  const bookingId = Array.isArray(rawBookingId) ? rawBookingId[0] : rawBookingId;
  if (!bookingId) {
    return res.status(422).json({ error: 'bookingId is required' });
  }
  const { date, time } = parsed.data;
  const supabase = getSupabase();

  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId);
    let bookingQuery = supabase
      .from('calendar_events')
      .select('id, appointment_id')
      .eq('workspace_id', workspaceId)
      .limit(1);

    bookingQuery = isUuid ? bookingQuery.eq('id', bookingId) : bookingQuery.eq('appointment_id', bookingId);
    const { data: existingBooking, error: bookingError } = await bookingQuery.maybeSingle();

    if (bookingError) {
      return res.status(500).json({ error: bookingError.message });
    }
    if (!existingBooking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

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

    if (updateError) {
      return res.status(500).json({ error: updateError.message });
    }

    return res.json({ success: true, booking_id: existingBooking.id, appointment_id: existingBooking.appointment_id, date, time });
  } catch (err: any) {
    console.error('[Bookings] /book/:bookingId patch error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ── GET /api/bookings/slots ──────────────────────────────────────────────────
/**
 * Returns booked time slots for a given date so the AI can report availability.
 * Query params: date (YYYY-MM-DD) required.
 */
router.get('/slots', verifyAuth, async (req: Request, res: Response) => {
  const workspaceId = req.workspace_id;
  const { date } = req.query as { date?: string };

  if (!workspaceId) return res.status(400).json({ error: 'Workspace ID required' });
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(422).json({ error: 'date query param required (YYYY-MM-DD)' });
  }

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('calendar_events')
    .select('event_time, title')
    .eq('workspace_id', workspaceId)
    .eq('event_date', date)
    .order('event_time', { ascending: true });

  if (error) return res.status(500).json({ error: error.message });

  return res.json({ date, booked_slots: (data || []).map(r => r.event_time) });
});

// ── GET /api/bookings ────────────────────────────────────────────────────────
/**
 * Returns all bookings for the workspace. Optional query param: agent_id.
 */
router.get('/', verifyAuth, async (req: Request, res: Response) => {
  const workspaceId = req.workspace_id;
  if (!workspaceId) return res.status(400).json({ error: 'Workspace ID required' });

  const { agent_id, limit = '50', offset = '0' } = req.query as Record<string, string>;
  const supabase = getSupabase();

  let query = supabase
    .from('calendar_events')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('event_date', { ascending: false })
    .order('event_time', { ascending: false })
    .range(Number(offset), Number(offset) + Number(limit) - 1);

  if (agent_id) query = query.eq('agent_id', agent_id);

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });

  return res.json({ bookings: data || [] });
});

export default router;
