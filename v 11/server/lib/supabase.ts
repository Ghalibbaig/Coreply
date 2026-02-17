import { createClient, SupabaseClient } from '@supabase/supabase-js';

let supabaseInstance: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!supabaseInstance) {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

    console.log('[Supabase] Initializing client...');
    console.log('[Supabase] URL:', supabaseUrl);
    console.log('[Supabase] Key exists:', !!supabaseKey);

    if (!supabaseUrl || !supabaseKey) {
      throw new Error(
        `Missing Supabase configuration: ${!supabaseUrl ? 'SUPABASE_URL' : ''} ${!supabaseKey ? 'SUPABASE_SERVICE_KEY' : ''}`
      );
    }

    supabaseInstance = createClient(supabaseUrl, supabaseKey);
  }
  return supabaseInstance;
}

// Export as a proxy that initializes on first access
export const supabase = new Proxy({} as any, {
  get: (target, prop) => {
    return getSupabase()[prop as keyof SupabaseClient];
  }
});
