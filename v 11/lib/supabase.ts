
import { createClient } from '@supabase/supabase-js';

// Read from environment variables only - no hardcoded credentials
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Validate that environment variables are set
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    '❌ Missing Supabase environment variables!\n\n' +
    'Please check your .env.local file and ensure these variables are set:\n' +
    '  - VITE_SUPABASE_URL\n' +
    '  - VITE_SUPABASE_ANON_KEY\n\n' +
    'See .env.example for the template.'
  );
}

export const supabase = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce'
    }
  }
);

export const isBrowserOnline = () => {
    if (typeof navigator === 'undefined') return true;
    return navigator.onLine;
};

export const isLikelyNetworkError = (error: unknown) => {
    const message = String((error as any)?.message || error || '').toLowerCase();
    return (
        message.includes('failed to fetch') ||
        message.includes('networkerror') ||
        message.includes('network request failed') ||
        message.includes('internet disconnected') ||
        message.includes('name_not_resolved') ||
        message.includes('connection timeout') ||
        message.includes('timeout')
    );
};

export const isStaleRefreshTokenError = (error: unknown) => {
    const message = String((error as any)?.message || error || '');
    return message.includes('Refresh Token Not Found') || message.includes('Invalid Refresh Token');
};

export const isSupabaseConfigured = () => {
    return !!supabaseUrl && !!supabaseAnonKey;
};
