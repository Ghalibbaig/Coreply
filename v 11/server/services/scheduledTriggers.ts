/**
 * scheduledTriggers.ts — E-5: Scheduled automation trigger engine.
 *
 * Implements a lightweight polling-based scheduler using node's built-in setInterval.
 * Polls every 60 seconds for automations whose trigger is 'specific_time' and fires
 * them when their scheduled window matches the current time (±1 minute tolerance).
 *
 * Automation rule schema for scheduled triggers:
 *   {
 *     trigger_event: 'specific_time',
 *     conditions: [],
 *     actions: [...],
 *     // Legacy shape:
 *     config: {
 *       schedule: {
 *         type: 'once' | 'daily' | 'weekly',
 *         time: 'HH:MM',           // 24-hour UTC time
 *         days?: [0-6],            // for weekly: 0=Sun … 6=Sat
 *         date?: 'YYYY-MM-DD',     // for once: specific date
 *       }
 *     }
 *     // Current builder-compatible fallbacks:
 *     // - action.config.schedule
 *     // - flow_node.data.schedule
 *   }
 *
 * The scheduler is started once from server/index.ts via startScheduler().
 * It is safe to call multiple times — subsequent calls are no-ops.
 */

import { getSupabase } from '../lib/supabase.js';
import { fireAutomationEvent } from './automationEngine.js';

const POLL_INTERVAL_MS = 60_000; // 60 s
const MATCH_WINDOW_MS  = 90_000; // fire if within ±90 s of target time
let   schedulerStarted = false;

interface ScheduleConfig {
  type: 'once' | 'daily' | 'weekly';
  time: string;   // HH:MM UTC
  days?: number[]; // 0-6 for weekly
  date?: string;   // YYYY-MM-DD for once
}

function asRecord(value: unknown): Record<string, any> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, any>;
}

function toScheduleConfig(candidate: unknown): ScheduleConfig | null {
  const root = asRecord(candidate);
  if (!root) return null;

  const source = asRecord(root.schedule) || root;
  const type = source.type;
  const time = source.time;

  if ((type !== 'once' && type !== 'daily' && type !== 'weekly') || typeof time !== 'string' || !time.trim()) {
    return null;
  }

  const schedule: ScheduleConfig = {
    type,
    time: time.trim(),
  };

  if (Array.isArray(source.days)) {
    const days = source.days
      .map((day: unknown) => Number(day))
      .filter((day: number) => Number.isInteger(day) && day >= 0 && day <= 6);
    if (days.length > 0) {
      schedule.days = days;
    }
  }

  if (typeof source.date === 'string' && source.date.trim()) {
    schedule.date = source.date.trim();
  }

  return schedule;
}

function extractSchedule(rule: Record<string, any>): ScheduleConfig | null {
  const direct = toScheduleConfig(rule.config);
  if (direct) return direct;

  const conditions = Array.isArray(rule.conditions) ? rule.conditions : [];
  for (const condition of conditions) {
    const schedule = toScheduleConfig(condition);
    if (schedule) return schedule;
  }

  const actions = Array.isArray(rule.actions) ? rule.actions : [];
  for (const action of actions) {
    const schedule = toScheduleConfig(asRecord(action)?.config);
    if (schedule) return schedule;
  }

  const flowNodes = Array.isArray(rule.flow_nodes) ? rule.flow_nodes : [];
  for (const node of flowNodes) {
    const schedule = toScheduleConfig(asRecord(node)?.data);
    if (schedule) return schedule;
  }

  return null;
}

/** Return true when "now" is within MATCH_WINDOW_MS of the target time today. */
function timeMatchesNow(schedule: ScheduleConfig, now: Date): boolean {
  const [hStr, mStr] = (schedule.time || '').split(':');
  const targetH = parseInt(hStr, 10);
  const targetM = parseInt(mStr, 10);

  if (isNaN(targetH) || isNaN(targetM)) return false;

  const todayUTC = new Date(now);
  todayUTC.setUTCHours(targetH, targetM, 0, 0);
  const diffMs = Math.abs(now.getTime() - todayUTC.getTime());

  if (diffMs > MATCH_WINDOW_MS) return false;

  switch (schedule.type) {
    case 'once': {
      if (!schedule.date) return false;
      const schedDate = new Date(schedule.date + 'T00:00:00Z').toISOString().split('T')[0];
      const todayDate = now.toISOString().split('T')[0];
      return schedDate === todayDate;
    }
    case 'daily':
      return true;
    case 'weekly': {
      if (!Array.isArray(schedule.days) || schedule.days.length === 0) return false;
      return schedule.days.includes(now.getUTCDay());
    }
    default:
      return false;
  }
}

async function runScheduledCheck(): Promise<void> {
  try {
    const supabase = getSupabase();
    const now = new Date();

    // Fetch all active automations with scheduled trigger type
    const { data: rules } = await supabase
      .from('automations')
      .select('id, workspace_id, trigger_event, trigger, actions, conditions, flow_nodes')
      .eq('active', true)
      .or('trigger_event.eq.specific_time,trigger.ilike.%scheduled%,trigger.ilike.%specific_time%');

    if (!rules || rules.length === 0) return;

    for (const rule of rules) {
      try {
        const schedule = extractSchedule(rule as Record<string, any>);

        if (!schedule?.time) continue;
        if (!timeMatchesNow(schedule, now)) continue;

        // Deduplicate: check if we already fired this rule in the last 2 minutes
        const { data: recentFire } = await supabase
          .from('automation_run_log')
          .select('id')
          .eq('automation_id', rule.id)
          .gte('fired_at', new Date(now.getTime() - 2 * 60_000).toISOString())
          .maybeSingle();

        if (recentFire) continue; // already fired this window

        // Record the fire attempt before executing to avoid double-fire
        await Promise.resolve(
          supabase.from('automation_run_log').insert([{
            automation_id: rule.id,
            workspace_id:  rule.workspace_id,
            fired_at:      now.toISOString(),
            trigger_type:  'specific_time',
            payload:       { schedule },
          }])
        ).catch(() => {}); // table may not exist yet — non-fatal

        await fireAutomationEvent(rule.workspace_id, 'specific_time' as any, {
          triggered_by: 'scheduler',
          schedule_type: schedule.type,
          schedule_time: schedule.time,
          fired_at:      now.toISOString(),
        });

        console.log(`[Scheduler] Fired automation ${rule.id} for workspace ${rule.workspace_id} at ${now.toISOString()}`);
      } catch (ruleErr: any) {
        console.error(`[Scheduler] Error processing rule ${rule.id}:`, ruleErr.message);
      }
    }
  } catch (err: any) {
    console.error('[Scheduler] runScheduledCheck error:', err.message);
  }
}

/**
 * Start the scheduled automation poller.
 * Safe to call multiple times — only one interval is created.
 */
export function startScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  // Run once immediately on startup to catch any immediately-due tasks
  runScheduledCheck().catch(() => {});

  setInterval(() => {
    runScheduledCheck().catch(() => {});
  }, POLL_INTERVAL_MS);

  console.log('[Scheduler] Scheduled automation trigger engine started (60s poll interval).');
}
