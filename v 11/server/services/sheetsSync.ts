/**
 * sheetsSync.ts — Google Sheets integration sync helper.
 *
 * Reads the workspace's google_sheets channel config from workspace_channel_configs.
 * Supports two modes:
 *   1. Webhook mode: POSTs JSON to a Zapier/Make.com webhook URL.
 *   2. Direct API mode: Appends rows via GoogleSheetsAdapter (service account).
 *
 * Called from:
 *   - server/routes/bookings.ts  → syncBookingToSheets()
 *   - server/services/messageRouting.ts → syncContactToSheets()
 *   - server/services/automationEngine.ts → sync_google_sheet action
 */

import { ChannelKeyManager } from './channelKeyManager.js';
import { GoogleSheetsAdapter } from '../adapters/googleSheetsAdapter.js';
import { appendBookingRow } from './googleWorkspace.js';

// ── Row builders ──────────────────────────────────────────────────────────────
export interface BookingSheetData {
  title?: string;
  timezone?: string;
  appointment_id?: string;
  contact_name: string;
  phone: string;
  date: string;
  time: string;
  location?: string;
  agent_id?: string;
  created_at?: string;
}

export interface ContactSheetData {
  name: string;
  phone?: string;
  email?: string;
  source?: string;
  status?: string;
  created_at?: string;
}

function bookingToRow(b: BookingSheetData): any[] {
  return [
    b.appointment_id || '',
    b.contact_name,
    b.phone,
    b.date,
    b.time,
    b.location || '',
    b.agent_id || '',
    b.created_at || new Date().toISOString(),
    b.title || '',
    b.timezone || '',
  ];
}

function contactToRow(c: ContactSheetData): any[] {
  return [
    c.name,
    c.phone || '',
    c.email || '',
    c.source || '',
    c.status || '',
    c.created_at || new Date().toISOString(),
  ];
}

// ── Core sync function ────────────────────────────────────────────────────────
async function syncRowToSheets(
  workspaceId: string,
  headers: string[],
  row: any[],
  webhookPayload: Record<string, any>
): Promise<void> {
  const config = await ChannelKeyManager.getChannelConfig(workspaceId, 'google_sheets');
  if (!config) return;

  const creds = config.credentials as any;

  // Signed-in Google account. Existing webhook connections still work when no refresh token is stored.
  if (creds?.refresh_token) {
    const appended = await appendBookingRow(workspaceId, row);
    if (!appended) throw new Error('Google Sheets is connected, but the row was not written.');
    return;
  }

  // Mode 1: Webhook URL (Zapier / Make.com / Apps Script)
  if (creds?.webhookUrl) {
    const response = await fetch(creds.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(webhookPayload),
    });
    if (!response.ok) throw new Error(`Sheets webhook failed (${response.status})`);
    return;
  }

  // Mode 2: Direct Google Sheets API (service account)
  if (creds?.serviceAccountJson && creds?.spreadsheetId) {
    try {
      const adapter = new GoogleSheetsAdapter({
        serviceAccountJson: typeof creds.serviceAccountJson === 'string'
          ? JSON.parse(creds.serviceAccountJson)
          : creds.serviceAccountJson,
        spreadsheetId: creds.spreadsheetId,
        sheetName: creds.sheetName || 'Sheet1',
      });
      const result = await adapter.appendRow(row);
      if (!result.success) throw new Error(result.error || 'Sheet append failed');
    } catch (err: any) {
      console.error('[SheetsSync] Direct API append failed:', err.message);
    }
  }
}

// ── Public API ────────────────────────────────────────────────────────────────
/**
 * Sync a new booking to the workspace's Google Sheets integration.
 */
export async function syncBookingToSheets(
  workspaceId: string,
  booking: BookingSheetData
): Promise<void> {
  const headers = ['appointment_id', 'name', 'phone', 'date', 'time', 'location', 'agent_id', 'created_at', 'service', 'timezone'];
  const row = bookingToRow(booking);
  const payload = { type: 'booking', ...booking };
  await syncRowToSheets(workspaceId, headers, row, payload);
}

/**
 * Sync a new CRM contact to the workspace's Google Sheets integration.
 */
export async function syncContactToSheets(
  workspaceId: string,
  contact: ContactSheetData
): Promise<void> {
  const headers = ['name', 'phone', 'email', 'source', 'status', 'created_at'];
  const row = contactToRow(contact);
  const payload = { type: 'contact', ...contact };
  await syncRowToSheets(workspaceId, headers, row, payload);
}
