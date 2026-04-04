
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

// Intercept refresh errors globally to handle "Invalid Refresh Token"
supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT') {
    // Session is already gone
  } else if (event === 'TOKEN_REFRESHED') {
    // Session refreshed successfully
  } else if (event === 'USER_UPDATED' || event === 'SIGNED_IN') {
    // Normal auth events
  }
});

// Helper to check if refresh failed and clear local storage if needed.
// This handles the "Invalid Refresh Token" error by forcing a logout.
const checkSessionHealth = async () => {
    try {
        const { error } = await supabase.auth.getSession();
        if (error && (error.message.includes('Refresh Token Not Found') || error.message.includes('Invalid Refresh Token'))) {
            console.warn('[Supabase] Stale session detected, clearing storage...');
            await supabase.auth.signOut();
            localStorage.removeItem('supabase.auth.token'); // Fallback manual clear
        }
    } catch (e) {
        // Silent catch
    }
};

// Run health check on load
if (typeof window !== 'undefined') {
    checkSessionHealth();
}

export const isSupabaseConfigured = () => {
    return !!supabaseUrl && !!supabaseAnonKey;
};
