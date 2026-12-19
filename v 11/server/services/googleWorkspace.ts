import { google } from 'googleapis';
import { ChannelKeyManager } from './channelKeyManager.js';

export type GoogleConnectProvider = 'google-sheets' | 'google-calendar';

function publicApiOrigin(): string {
  const explicit = process.env.API_PUBLIC_URL?.replace(/\/$/, '');
  if (explicit) return explicit;
  const base = process.env.BASE_URL?.replace(/\/$/, '') || '';
  if (base.includes('://coreply.my') || base.includes('://www.coreply.my')) {
    return 'https://api.coreply.my';
  }
  return base;
}

export function googleOAuthSettings() {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const apiOrigin = publicApiOrigin();
  if (!clientId || !clientSecret || !apiOrigin) return null;
  return {
    clientId,
    clientSecret,
    redirectUri: `${apiOrigin}/api/channels/oauth/google/callback`,
  };
}

export function createGoogleOAuthClient() {
  const settings = googleOAuthSettings();
  if (!settings) {
    throw new Error('Google sign-in is not configured on the server.');
  }
  return new google.auth.OAuth2(settings.clientId, settings.clientSecret, settings.redirectUri);
}

export function googleAuthUrl(provider: GoogleConnectProvider, state: string): string {
  const scopes = provider === 'google-sheets'
    ? ['openid', 'email', 'https://www.googleapis.com/auth/spreadsheets']
    : ['openid', 'email', 'https://www.googleapis.com/auth/calendar.events'];
  return createGoogleOAuthClient().generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: true,
    scope: scopes,
    state,
  });
}

export async function exchangeGoogleCode(code: string) {
  const client = createGoogleOAuthClient();
  const { tokens } = await client.getToken(code);
  if (!tokens.refresh_token) {
    throw new Error('Google did not return a refresh token. Approve access again.');
  }
  client.setCredentials(tokens);
  const profile = await google.oauth2({ version: 'v2', auth: client }).userinfo.get();
  return {
    refreshToken: tokens.refresh_token,
    email: profile.data.email || '',
    client,
  };
}

async function authFromRefreshToken(refreshToken: string) {
  const client = createGoogleOAuthClient();
  client.setCredentials({ refresh_token: refreshToken });
  return client;
}

export async function createBookingsSpreadsheet(refreshToken: string) {
  const auth = await authFromRefreshToken(refreshToken);
  const sheets = google.sheets({ version: 'v4', auth });
  const created = await sheets.spreadsheets.create({
    requestBody: {
      properties: { title: 'CoReply Bookings' },
      sheets: [{ properties: { title: 'Bookings' } }],
    },
  });
  const spreadsheetId = created.data.spreadsheetId;
  if (!spreadsheetId) throw new Error('Google did not return a spreadsheet.');
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: 'Bookings!A1:J1',
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values: [['appointment_id', 'name', 'phone', 'date', 'time', 'location', 'agent_id', 'created_at', 'service', 'timezone']],
    },
  });
  return {
    spreadsheetId,
    spreadsheetUrl: created.data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
  };
}

export async function appendBookingRow(workspaceId: string, row: unknown[]): Promise<boolean> {
  const config = await ChannelKeyManager.getChannelConfig(workspaceId, 'google_sheets');
  const creds = config?.credentials as { refresh_token?: string; spreadsheetId?: string; email?: string } | undefined;
  if (!creds?.refresh_token) return false;

  let spreadsheetId = creds.spreadsheetId;
  if (!spreadsheetId) {
    const created = await createBookingsSpreadsheet(creds.refresh_token);
    spreadsheetId = created.spreadsheetId;
    await ChannelKeyManager.saveChannelConfig(workspaceId, 'google_sheets', 'Google Sheets', {
      ...creds,
      refresh_token: creds.refresh_token,
      spreadsheetId,
      spreadsheetUrl: created.spreadsheetUrl,
    });
  }

  const auth = await authFromRefreshToken(creds.refresh_token);
  const sheets = google.sheets({ version: 'v4', auth });
  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: 'Bookings!A:J',
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [row] },
  });
  return true;
}

function to24Hour(raw: string): string | null {
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = match[2];
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  if (hour > 23) return null;
  return `${String(hour).padStart(2, '0')}:${minute}`;
}

export async function createCalendarEvent(
  workspaceId: string,
  booking: {
    title?: string;
    customer?: string;
    phone?: string;
    email?: string;
    date: string;
    time: string;
    location?: string;
    appointmentId?: string;
    timezone?: string;
  }
): Promise<boolean> {
  const config = await ChannelKeyManager.getChannelConfig(workspaceId, 'google_calendar');
  const creds = config?.credentials as { refresh_token?: string; calendarId?: string } | undefined;
  if (!creds?.refresh_token) return false;

  const startTime = to24Hour(booking.time);
  if (!startTime || !/^\d{4}-\d{2}-\d{2}$/.test(booking.date)) return false;
  const [hour, minute] = startTime.split(':').map(Number);
  const endHour = (hour + 1) % 24;
  const endDate = hour === 23
    ? new Date(Date.UTC(
      Number(booking.date.slice(0, 4)),
      Number(booking.date.slice(5, 7)) - 1,
      Number(booking.date.slice(8, 10)) + 1
    )).toISOString().slice(0, 10)
    : booking.date;
  const timeZone = booking.timezone || 'UTC';
  const auth = await authFromRefreshToken(creds.refresh_token);
  const calendar = google.calendar({ version: 'v3', auth });
  await calendar.events.insert({
    calendarId: creds.calendarId || 'primary',
    requestBody: {
      summary: booking.title || `Booking — ${booking.customer || 'Customer'}`,
      location: booking.location || undefined,
      description: [
        booking.customer ? `Customer: ${booking.customer}` : '',
        booking.phone ? `Phone: ${booking.phone}` : '',
        booking.email ? `Email: ${booking.email}` : '',
        booking.appointmentId ? `Appointment: ${booking.appointmentId}` : '',
      ].filter(Boolean).join('\n'),
      start: { dateTime: `${booking.date}T${startTime}:00`, timeZone },
      end: { dateTime: `${endDate}T${String(endHour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`, timeZone },
    },
  });
  return true;
}
