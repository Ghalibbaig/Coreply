/**
 * automationEngine.ts — Server-side event-driven automation execution engine.
 *
 * Call fireAutomationEvent() from any route after a system event occurs.
 * The engine queries the automations table, evaluates conditions, and runs
 * actions (webhook, create_task, update_contact, add_tag, send_notification).
 *
 * Supported triggers (AutomationTrigger):
 *   form_submitted | new_contact | inbox_message | booking_created | tag_added
 */

import { getSupabase } from '../lib/supabase.js';
import { syncBookingToSheets, syncContactToSheets } from './sheetsSync.js';

// ── Public types ──────────────────────────────────────────────────────────────
export type AutomationTrigger =
  | 'form_submitted'
  | 'new_contact'
  | 'inbox_message'
  | 'booking_created'
  | 'tag_added';

// ── Internal types ────────────────────────────────────────────────────────────
interface AutomationCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than';
  value: string;
}

interface AutomationAction {
  type: string;
  config: Record<string, any>;
}

interface AutomationRule {
  id: string;
  workspace_id: string;
  active: boolean;
  trigger_event?: string; // canonical trigger name (new schema)
  trigger?: string;       // legacy human-readable label
  conditions: AutomationCondition[];
  actions: AutomationAction[];
}

// ── Condition evaluation ──────────────────────────────────────────────────────
function evalCondition(cond: AutomationCondition, payload: Record<string, any>): boolean {
  const fieldVal = String(payload[cond.field] ?? '');
  const compare  = String(cond.value ?? '');
  switch (cond.operator) {
    case 'equals':       return fieldVal === compare;
    case 'not_equals':   return fieldVal !== compare;
    case 'contains':     return fieldVal.toLowerCase().includes(compare.toLowerCase());
    case 'greater_than': return Number(fieldVal) > Number(compare);
    case 'less_than':    return Number(fieldVal) < Number(compare);
    default:             return true;
  }
}

function conditionsMet(conditions: AutomationCondition[], payload: Record<string, any>): boolean {
  if (!conditions || conditions.length === 0) return true;
  return conditions.every(c => evalCondition(c, payload));
}

// ── Action execution ──────────────────────────────────────────────────────────
async function runAction(
  workspaceId: string,
  action: AutomationAction,
  payload: Record<string, any>
): Promise<void> {
  const supabase = getSupabase();

  try {
    switch (action.type) {

      case 'webhook': {
        const url = String(action.config.url || '');
        if (!url) break;
        await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, _source: 'coreply_automation' }),
        }).catch(err => console.error('[AutomEng] webhook delivery failed:', err.message));
        break;
      }

      case 'create_task': {
        await supabase.from('tasks').insert([{
          workspace_id: workspaceId,
          title:      action.config.title || `Follow-up: ${payload.contact_name || 'Contact'}`,
          customer:   payload.contact_name || payload.name || '',
          tag:        action.config.tag       || 'automation',
          tag_color:  action.config.tag_color || 'bg-blue-100 text-blue-700',
          status:     action.config.status    || 'new-lead',
          priority:   action.config.priority  || 'Medium',
          due_date:   action.config.due_date  || new Date(Date.now() + 86_400_000).toISOString().split('T')[0],
          created_at: new Date().toISOString(),
        }]);
        break;
      }

      case 'update_contact': {
        const contactId = payload.contact_id;
        if (!contactId) break;
        const updates: Record<string, string> = {};
        if (action.config.status) updates.status = action.config.status;
        if (action.config.stage)  updates.stage  = action.config.stage;
        if (Object.keys(updates).length > 0) {
          await supabase.from('contacts')
            .update(updates)
            .eq('id', contactId)
            .eq('workspace_id', workspaceId);
        }
        break;
      }

      case 'add_tag': {
        const contactId = payload.contact_id;
        if (!contactId || !action.config.tag) break;
        const { data: existing } = await supabase
          .from('contacts')
          .select('tags')
          .eq('id', contactId)
          .eq('workspace_id', workspaceId)
          .maybeSingle();
        const tags: string[] = Array.isArray(existing?.tags) ? existing.tags : [];
        const newTag = String(action.config.tag);
        if (!tags.includes(newTag)) {
          await supabase.from('contacts')
            .update({ tags: [...tags, newTag] })
            .eq('id', contactId)
            .eq('workspace_id', workspaceId);
        }
        break;
      }

      case 'send_notification': {
        const { error } = await supabase.from('notifications').insert([{
          workspace_id: workspaceId,
          title:        action.config.title   || 'Automation Alert',
          message:      action.config.message || `Triggered by ${payload._trigger || 'event'}`,
          type:         'automation',
          read:         false,
          metadata:     payload,
          created_at:   new Date().toISOString(),
        }]);
        if (error) console.warn('[AutomEng] notification insert skipped:', error.message);
        break;
      }

      // send_email / send_sms — delegate to external webhook until direct transport is wired
      case 'send_email':
      case 'send_sms': {
        const url = String(action.config.webhook_url || action.config.url || '');
        if (!url) throw new Error('No delivery webhook configured');
        const confirmation = action.type === 'send_email' && payload._trigger === 'booking_created' && payload.email
          ? {
              to: payload.email,
              subject: `Booking confirmation: ${payload.appointment_id}`,
              text: [
                `Hello ${payload.contact_name},`, `Your booking for ${payload.title} is confirmed.`,
                `${payload.date} at ${payload.time} ${payload.timezone || ''}`.trim(),
                payload.location, `Reference: ${payload.appointment_id}`,
              ].filter(Boolean).join('\n'),
            } : {};
        const delivery = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: action.type, ...payload, ...confirmation }),
        });
        if (!delivery.ok) throw new Error(`Delivery webhook returned ${delivery.status}`);
        break;
      }

      // M-3: Slack notification
      case 'slack_notify': {
        const text = interpolateTemplate(String(action.config.message || 'Automation triggered.'), payload);
        await sendSlackNotification(workspaceId, text).catch(err =>
          console.error('[AutomEng] slack_notify failed:', err.message));
        break;
      }

      // M-1: Sync row to workspace Google Sheets
      case 'sync_google_sheet': {
        const sheetTarget = String(action.config.target || 'contact');
        if (sheetTarget === 'booking') {
          if (payload._trigger === 'booking_created' && payload.direct_sheet_sync) break;
          await syncBookingToSheets(workspaceId, {
            appointment_id: String(payload.appointment_id || ''),
            contact_name:   String(payload.contact_name || payload.name || ''),
            phone:          String(payload.phone || ''),
            date:           String(payload.date || ''),
            time:           String(payload.time || ''),
            location:       String(payload.location || ''),
            created_at:     new Date().toISOString(),
          }).catch(err => console.error('[AutomEng] sync_google_sheet (booking) failed:', err.message));
        } else {
          await syncContactToSheets(workspaceId, {
            name:       String(payload.contact_name || payload.name || ''),
            phone:      String(payload.phone || ''),
            email:      String(payload.email || ''),
            source:     String(payload.source || ''),
            status:     String(payload.status || ''),
            created_at: new Date().toISOString(),
          }).catch(err => console.error('[AutomEng] sync_google_sheet (contact) failed:', err.message));
        }
        break;
      }

      default:
        console.log(`[AutomEng] Unhandled action type: "${action.type}"`);
    }
  } catch (err: any) {
    console.error(`[AutomEng] Action "${action.type}" threw:`, err.message);
  }
}

// ── Template interpolation ────────────────────────────────────────────────────
/**
 * Replace {{field_name}} placeholders in a template string with matching
 * values from the payload object.
 */
function interpolateTemplate(template: string, data: Record<string, any>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => String(data[key] ?? ''));
}

// ── Slack helper (M-3) ───────────────────────────────────────────────────────
/**
 * Send a plain-text message to the workspace's configured Slack incoming webhook.
 * No-ops silently when no Slack webhook is configured.
 */
export async function sendSlackNotification(
  workspaceId: string,
  text: string
): Promise<void> {
  const supabase = getSupabase();
  const { data: slackRow } = await supabase
    .from('workspace_channel_configs')
    .select('credentials_encrypted, config_metadata')
    .eq('workspace_id', workspaceId)
    .eq('channel_type', 'slack_webhook')
    .eq('is_active', true)
    .maybeSingle();

  // Try plain credentials field first (some rows store unencrypted JSON), then config_metadata
  const creds: any =
    slackRow?.credentials_encrypted ?? slackRow?.config_metadata ?? null;
  const webhookUrl =
    typeof creds === 'object' && creds !== null
      ? creds.webhookUrl || creds.webhook_url
      : null;

  if (!webhookUrl) return;

  await fetch(webhookUrl, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ text }),
  });
}

// ── E-4: Auto CRM pipeline stage progression ─────────────────────────────────
/**
 * Stage transition map.  On each trigger, advance the contact to the next stage
 * if they are currently at or before the expected stage.
 */
const STAGE_ORDER = ['New Lead', 'Contacted', 'Qualified', 'Booked'] as const;
type CrmStage = typeof STAGE_ORDER[number];

const TRIGGER_STAGE_MAP: Partial<Record<AutomationTrigger, CrmStage>> = {
  new_contact:     'Contacted',
  inbox_message:   'Contacted',
  booking_created: 'Booked',
};

/**
 * Automatically advance a contact's CRM stage based on the event that fired.
 * Only moves the stage FORWARD — never demotes.
 */
export async function advanceContactStage(
  workspaceId: string,
  contactId: string,
  trigger: AutomationTrigger
): Promise<void> {
  const targetStage = TRIGGER_STAGE_MAP[trigger];
  if (!targetStage || !contactId) return;

  try {
    const supabase = getSupabase();
    const { data: contact } = await supabase
      .from('contacts')
      .select('status')
      .eq('id', contactId)
      .eq('workspace_id', workspaceId)
      .maybeSingle();

    if (!contact) return;

    const currentIdx = STAGE_ORDER.indexOf((contact.status as CrmStage) ?? 'New Lead');
    const targetIdx  = STAGE_ORDER.indexOf(targetStage);

    // Only advance, never demote
    if (targetIdx <= currentIdx) return;

    await supabase
      .from('contacts')
      .update({ status: targetStage, last_contacted: new Date().toISOString() })
      .eq('id', contactId)
      .eq('workspace_id', workspaceId);
  } catch (err: any) {
    console.error('[AutomEng] advanceContactStage error:', err.message);
  }
}

// ── Public API ────────────────────────────────────────────────────────────────
/**
 * Fire an automation event for a workspace.
 *
 * Fetches all active automation rules, checks whether each rule's trigger
 * matches triggerType, evaluates conditions against payload, and runs actions.
 *
 * @example
 *   await fireAutomationEvent(workspaceId, 'booking_created', {
 *     contact_id: 'uuid',
 *     contact_name: 'Alice',
 *     date: '2026-04-10',
 *     time: '14:00',
 *   });
 */
export async function fireAutomationEvent(
  workspaceId: string,
  triggerType: AutomationTrigger,
  payload: Record<string, any>
): Promise<void> {
  try {
    const supabase = getSupabase();

    const { data: rules, error } = await supabase
      .from('automations')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('active', true);

    if (error || !rules || rules.length === 0) return;

    const enriched = { ...payload, _trigger: triggerType, workspace_id: workspaceId };

    for (const rule of rules as AutomationRule[]) {
      // Support both canonical trigger_event column and legacy trigger column
      const ruleKey = String(rule.trigger_event || rule.trigger || '').toLowerCase();
      if (!ruleKey.includes(triggerType) && ruleKey !== triggerType) continue;

      const conditions: AutomationCondition[] = Array.isArray(rule.conditions) ? rule.conditions : [];
      if (!conditionsMet(conditions, enriched)) continue;

      const actions: AutomationAction[] = Array.isArray(rule.actions) ? rule.actions : [];
      for (const action of actions) {
        await runAction(workspaceId, action, enriched);
      }
    }

    // E-4: Auto-advance contact CRM stage based on event type
    if (payload.contact_id) {
      await advanceContactStage(workspaceId, String(payload.contact_id), triggerType);
    }
  } catch (err: any) {
    console.error('[AutomEng] fireAutomationEvent error:', err.message);
  }
}
