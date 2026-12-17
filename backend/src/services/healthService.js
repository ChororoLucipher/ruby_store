import { getPool, query } from '../models/db.js';

export async function checkHealth() {
  if (!getPool()) return { status: 'ok', database: 'not configured' };

  try {
    await query('SELECT 1');
    return { status: 'ok', database: 'connected' };
  } catch {
    return { status: 'degraded', database: 'unreachable' };
  }
}
