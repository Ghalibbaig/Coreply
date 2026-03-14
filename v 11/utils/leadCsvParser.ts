/** A parsed lead row from the import textarea */
export interface ImportedLead {
  full_name: string;
  phone: string;
  email: string;
  company: string;
}

/**
 * Parse a raw CSV/text blob from the lead import textarea.
 * Accepts an optional header row and comma-separated columns: name, phone, email, company.
 */
export function parseLeadImportText(text: string): ImportedLead[] {
  const rows = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (rows.length === 0) return [];

  const firstRow = rows[0].toLowerCase();
  const hasHeader =
    firstRow.includes('phone') || firstRow.includes('name') || firstRow.includes('email');
  const dataRows = hasHeader ? rows.slice(1) : rows;

  return dataRows
    .map((line) => line.split(',').map((part) => part.trim()))
    .filter((parts) => parts.length >= 1 && parts[0])
    .map((parts) => ({
      full_name: parts[0] || '',
      phone: parts[1] || parts[0],
      email: parts[2] || '',
      company: parts[3] || '',
    }))
    .filter((lead) => !!lead.phone);
}

/**
 * Escape a value for safe inclusion in a CSV cell.
 * Wraps values containing commas, quotes, or newlines in double-quotes.
 */
export function escapeCsv(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
