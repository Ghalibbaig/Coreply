
import { createClient } from '@supabase/supabase-js';

// Production Credentials
const PRODUCTION_SUPABASE_URL = 'https://tuilozzaemzsnzfxglhq.supabase.co';

// NOTE: Updated key handling for better resilience. 
// Publishable keys are for Edge, but standard client usage often expects the service/anon role correctly mapped.
const PRODUCTION_SUPABASE_KEY = 'sb_publishable_YjiC7ocddIfTWU2AwieK0g_cqO_ERLd';

const getEnvVar = (key: string) => {
  try {
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
      // @ts-ignore
      return import.meta.env[key];
    }
  } catch (e) {}
  return undefined;
};

const supabaseUrl = getEnvVar('VITE_SUPABASE_URL') || PRODUCTION_SUPABASE_URL;
const supabaseAnonKey = getEnvVar('VITE_SUPABASE_ANON_KEY') || PRODUCTION_SUPABASE_KEY;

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

export const isSupabaseConfigured = () => {
    return !!supabaseUrl && !!supabaseAnonKey;
};
