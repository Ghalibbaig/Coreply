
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

// The demo workspace id ("mock-ws") is not a UUID, so PostgREST rejects it with 400.
// Answer those reads locally with an empty result instead of hitting the network.
const demoAwareFetch: typeof fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const method = (init?.method || (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase();
  if ((method === 'GET' || method === 'HEAD') && url.includes('/rest/v1/') && url.includes('mock-ws')) {
    return Promise.resolve(new Response(method === 'HEAD' ? null : '[]', { status: 200, headers: { 'Content-Type': 'application/json', 'Content-Range': '*/0' } }));
  }
  return fetch(input, init);
};

export const supabase = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    global: { fetch: demoAwareFetch },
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
