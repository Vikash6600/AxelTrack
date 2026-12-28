import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const rawUrl =
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_SUPABASE_URL?.trim()) || '';

export const supabaseUrl = rawUrl
  .replace(/\/(rest|auth)\/v1\/?$/, '')
  .replace(/\/+$/, '');

const supabaseKey = (
  (typeof process !== 'undefined' &&
    (process.env?.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env?.EXPO_PUBLIC_SUPABASE_ANON_KEY)) ||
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
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);

AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    void supabase.auth.startAutoRefresh();
  } else {
    void supabase.auth.stopAutoRefresh();
  }
});
