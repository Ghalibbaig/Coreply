/**
 * Google Sheets Integration Adapter
 * Handles reading/writing data to Google Sheets
 */

import { google } from 'googleapis';

interface GoogleSheetsConfig {
  serviceAccountJson: any; // Google service account JSON
  spreadsheetId: string;
  sheetName: string; // Default sheet name
}

export class GoogleSheetsAdapter {
  private sheets: any;
  private config: GoogleSheetsConfig;

  constructor(config: GoogleSheetsConfig) {
    this.config = config;

    // Authenticate with service account
    const auth = new google.auth.GoogleAuth({
      credentials: config.serviceAccountJson,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    this.sheets = google.sheets({ version: 'v4', auth });
  }

  /**
   * Append a row to the sheet
   */
  async appendRow(values: any[]): Promise<{
    success: boolean;
    updates?: any;
    error?: string;
  }> {
    try {
      const request = {
        spreadsheetId: this.config.spreadsheetId,
        range: `${this.config.sheetName}!A:Z`,
        valueInputOption: 'USER_ENTERED',
        resource: {
          values: [values],
        },
      };

      const result = await this.sheets.spreadsheets.values.append(request);

      return {
        success: true,
        updates: result.data.updates,
      };
    } catch (error: any) {
      console.error('Append row error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Append multiple rows
   */
  async appendRows(rows: any[][]): Promise<{
    success: boolean;
    updates?: any;
    error?: string;
  }> {
    try {
      const request = {
        spreadsheetId: this.config.spreadsheetId,
        range: `${this.config.sheetName}!A:Z`,
        valueInputOption: 'USER_ENTERED',
        resource: {
          values: rows,
        },
      };

      const result = await this.sheets.spreadsheets.values.append(request);

      return {
        success: true,
        updates: result.data.updates,
      };
    } catch (error: any) {
      console.error('Append rows error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Read data from sheet
   */
  async readRows(range: string = `${this.config.sheetName}!A:Z`): Promise<{
    success: boolean;
    values?: any[][];
    error?: string;
  }> {
    try {
      const request = {
        spreadsheetId: this.config.spreadsheetId,
        range,
      };

      const result = await this.sheets.spreadsheets.values.get(request);

      return {
        success: true,
        values: result.data.values || [],
      };
    } catch (error: any) {
      console.error('Read rows error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Update a cell or range
   */
  async updateRange(
    range: string,
    values: any[][]
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const request = {
        spreadsheetId: this.config.spreadsheetId,
        range: `${this.config.sheetName}!${range}`,
        valueInputOption: 'USER_ENTERED',
        resource: {
          values,
        },
      };

      await this.sheets.spreadsheets.values.update(request);

      return { success: true };
    } catch (error: any) {
      console.error('Update range error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Sync chat logs to Google Sheets
   * Use case: Backup conversation history
   */
  async syncChatLogs(
    sessionId: string,
    messages: Array<{ role: string; text: string; timestamp: string }>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const rows = messages.map(msg => [
        sessionId,
        msg.role,
        msg.text,
        msg.timestamp,
      ]);

      return await this.appendRows(rows);
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Sync contacts/leads to Google Sheets
   * Use case: CRM integration
   */
  async syncContacts(
    contacts: Array<{
      name: string;
      email?: string;
      phone?: string;
      lastMessage?: string;
    }>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const rows = contacts.map(contact => [
        contact.name,
        contact.email || '',
        contact.phone || '',
        contact.lastMessage || '',
        new Date().toISOString(),
      ]);

      return await this.appendRows(rows);
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Create a new sheet in the spreadsheet
   */
  async createSheet(sheetName: string): Promise<{
    success: boolean;
    sheetId?: number;
    error?: string;
  }> {
    try {
      const request = {
        spreadsheetId: this.config.spreadsheetId,
        resource: {
          requests: [
            {
              addSheet: {
                properties: {
                  title: sheetName,
                },
              },
            },
          ],
        },
      };

      const result = await this.sheets.spreadsheets.batchUpdate(request);

      const sheetId = result.data.replies?.[0]?.addSheet?.properties?.sheetId;

      return {
        success: true,
        sheetId,
      };
    } catch (error: any) {
      console.error('Create sheet error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }
}
