import { createClient } from '@supabase/supabase-js';

const env =
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env) ||
  {};

const rawUrl = env.VITE_SUPABASE_URL?.trim() || '';
export const supabaseUrl = rawUrl
  .replace(/\/(rest|auth)\/v1\/?$/, '')
  .replace(/\/+$/, '');

const supabaseKey = (
  env.VITE_SUPABASE_ANON_KEY ||
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();

const isPlaceholder =
  !supabaseUrl ||
  !supabaseKey ||
  supabaseUrl.toLowerCase().includes('your-project-ref') ||
  supabaseKey.toLowerCase().includes('your-publishable');

export const isSupabaseConfigured = !isPlaceholder;

export const supabase = createClient(
  supabaseUrl || 'https://not-configured.supabase.co',
  supabaseKey || 'not-configured',
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  }
);
