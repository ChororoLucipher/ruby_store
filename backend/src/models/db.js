import { createClient } from '@supabase/supabase-js';
import { config } from '../config/index.js';
import AppError from '../utils/AppError.js';

const CLIENT_OPTIONS = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    // Password-reset links put the recovery token in the URL hash, which the
    // frontend posts back to the backend.
    flowType: 'implicit',
  },
};

let client = null;

// Returns the shared server-side Supabase client, or null when the URL or
// secret key is not set. The secret key bypasses Row Level Security, so this
// client must only ever be used in the backend. Never sign a user in on it.
export function getSupabase() {
  const { url, secretKey } = config.supabase;
  if (!url || !secretKey) return null;
  if (!client) client = createClient(url, secretKey, CLIENT_OPTIONS);
  return client;
}

// Same as getSupabase(), but throws if Supabase is not configured.
export function db() {
  const supabase = getSupabase();
  if (!supabase) {
    throw new AppError('The database is not configured.', 503, 'SUPABASE_NOT_CONFIGURED');
  }
  return supabase;
}

// A fresh, throwaway client for one sign-in or token refresh, so a user's
// session never sticks to the shared client.
export function createAuthClient() {
  const { url, secretKey } = config.supabase;
  if (!url || !secretKey) {
    throw new AppError('The database is not configured.', 503, 'SUPABASE_NOT_CONFIGURED');
  }
  return createClient(url, secretKey, CLIENT_OPTIONS);
}
