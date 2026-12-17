import { createClient } from '@supabase/supabase-js';
import { config } from '../config/index.js';

let client = null;

// Returns the shared server-side Supabase client, or null when the URL or
// secret key is not set. The secret key bypasses Row Level Security, so this
// client must only ever be used in the backend.
export function getSupabase() {
  const { url, secretKey } = config.supabase;
  if (!url || !secretKey) return null;
  if (!client) {
    client = createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

// Same as getSupabase(), but throws if Supabase is not configured.
export function db() {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error('Supabase is not configured (SUPABASE_URL / SUPABASE_SECRET_KEY missing)');
  }
  return supabase;
}
