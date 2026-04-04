/**
 * forms.ts — Form submission endpoint.
 *
 * Public route:
 *   POST /api/forms/:formId/submit   — Submit form data (no auth, public-facing)
 *
 * Authenticated routes:
 *   GET  /api/forms/:formId/submissions — List submissions for a form
 *   GET  /api/forms                     — List all forms in workspace
 */

import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getSupabase } from '../lib/supabase.js';
import { verifyAuth } from '../middleware/auth.js';
import { fireAutomationEvent } from '../services/automationEngine.js';

const router = Router();

// Basic submission schema — accept any key/value pairs in `data`
const SubmitSchema = z.object({
  data: z.record(z.unknown()).refine(
    d => Object.keys(d).length > 0,
    { message: 'data must not be empty' }
  ),
  source_url: z.string().url().optional(),
});

// ── POST /api/forms/:formId/submit ───────────────────────────────────────────
/**
 * Public endpoint — no auth required.
 * Writes to form_submissions and fires form_submitted automation event.
 */
router.post('/:formId/submit', async (req: Request, res: Response) => {
  const { formId } = req.params;

  if (!formId) {
    return res.status(400).json({ error: 'formId is required' });
  }

  const parsed = SubmitSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json({ error: 'Validation failed', details: parsed.error.flatten() });
  }

  const { data: formData, source_url } = parsed.data;

  const supabase = getSupabase();

  // Look up the form to get workspace_id (and verify form exists)
  const { data: form, error: formError } = await supabase
    .from('forms')
    .select('id, workspace_id, name')
    .eq('id', formId)
    .maybeSingle();

  if (formError || !form) {
    return res.status(404).json({ error: 'Form not found' });
  }

  const workspaceId = form.workspace_id as string;

  // Insert submission
  const { data: submission, error: insertError } = await supabase
    .from('form_submissions')
    .insert([{
      form_id:      formId,
      workspace_id: workspaceId,
      data:         formData,
      source_url:   source_url || null,
      submitted_at: new Date().toISOString(),
    }])
    .select('id')
    .single();

  if (insertError) {
    console.error('[Forms] insert error:', insertError);
    return res.status(500).json({ error: 'Failed to save submission' });
  }

  // Upsert contact from form data if name/email/phone present
  let contactId: string | undefined;
  const name  = String(formData.name  || formData.full_name || '').trim();
  const email = String(formData.email || '').trim().toLowerCase();
  const phone = String(formData.phone || formData.phone_number || '').trim();

  if (name || email || phone) {
    const contactPayload: Record<string, any> = {
      workspace_id: workspaceId,
      status:       'New Lead',
      source:       'form',
      created_at:   new Date().toISOString(),
    };
    if (name)  contactPayload.name  = name;
    if (email) contactPayload.email = email;
    if (phone) { contactPayload.phone = phone; contactPayload.phone_or_id = phone; }

    // Prefer email dedup, then phone, then insert new
    let upsertQuery = supabase.from('contacts');
    if (email) {
      const { data: c } = await upsertQuery.select('id').eq('workspace_id', workspaceId).eq('email', email).maybeSingle();
      if (c) {
        contactId = c.id;
        await supabase.from('contacts').update({ name: name || undefined, phone: phone || undefined, last_contacted: new Date().toISOString() }).eq('id', contactId);
      }
    }
    if (!contactId && phone) {
      const { data: c } = await supabase.from('contacts').select('id').eq('workspace_id', workspaceId).eq('phone', phone).maybeSingle();
      if (c) {
        contactId = c.id;
        await supabase.from('contacts').update({ name: name || undefined, email: email || undefined, last_contacted: new Date().toISOString() }).eq('id', contactId);
      }
    }
    if (!contactId) {
      const { data: newC } = await supabase.from('contacts').insert([contactPayload]).select('id').single();
      contactId = newC?.id;
    }
  }

  // Fire automation event
  await fireAutomationEvent(workspaceId, 'form_submitted', {
    form_id:       formId,
    form_name:     form.name || '',
    submission_id: submission.id,
    contact_id:    contactId || '',
    contact_name:  name,
    email,
    phone,
    ...formData,
  });

  return res.status(201).json({ success: true, submission_id: submission.id });
});

// ── GET /api/forms/:formId/submissions ───────────────────────────────────────
router.get('/:formId/submissions', verifyAuth, async (req: Request, res: Response) => {
  const workspaceId = req.workspace_id;
  const { formId } = req.params;
  if (!workspaceId) return res.status(400).json({ error: 'Workspace ID required' });

  const supabase = getSupabase();

  // Verify form belongs to workspace
  const { data: form } = await supabase
    .from('forms')
    .select('id')
    .eq('id', formId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  if (!form) return res.status(404).json({ error: 'Form not found' });

  const { limit = '50', offset = '0' } = req.query as Record<string, string>;

  const { data, error } = await supabase
    .from('form_submissions')
    .select('*')
    .eq('form_id', formId)
    .eq('workspace_id', workspaceId)
    .order('submitted_at', { ascending: false })
    .range(Number(offset), Number(offset) + Number(limit) - 1);

  if (error) return res.status(500).json({ error: error.message });
  return res.json({ submissions: data || [] });
});

// ── GET /api/forms ────────────────────────────────────────────────────────────
router.get('/', verifyAuth, async (req: Request, res: Response) => {
  const workspaceId = req.workspace_id;
  if (!workspaceId) return res.status(400).json({ error: 'Workspace ID required' });

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('forms')
    .select('id, name, created_at, updated_at')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  return res.json({ forms: data || [] });
});

export default router;
