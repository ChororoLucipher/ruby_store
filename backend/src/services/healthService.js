import { getSupabase } from '../models/db.js';

export async function checkHealth() {
  const supabase = getSupabase();
  if (!supabase) return { status: 'ok', database: 'not configured' };

  // A cheap call that needs both a reachable URL and a valid secret key.
  try {
    const { error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1 });
    if (error) return { status: 'degraded', database: 'unreachable' };
    return { status: 'ok', database: 'connected' };
  } catch {
    return { status: 'degraded', database: 'unreachable' };
  }
}
