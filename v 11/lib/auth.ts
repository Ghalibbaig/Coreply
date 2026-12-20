export function resolveAuthRedirectUrl(): string {
  const configured = (import.meta.env.VITE_PUBLIC_SITE_URL || '').trim();
  if (configured) return configured;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'https://coreply.my';
    }
    return window.location.origin;
  }
  return 'https://coreply.my';
}

export const PASSWORD_REQUIREMENTS =
  'Use at least 6 characters, including an uppercase letter, a lowercase letter, a number, and a symbol.';

export function normalizeAuthEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateAuthPassword(password: string): boolean {
  return password.length >= 6 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9]/.test(password);
}
