import { db } from './db.js';
import { mapDbError } from './dbErrors.js';

// Everything the Dashboard shows, from one database call.
export async function dashboardSummary() {
  const { data, error } = await db().rpc('dashboard_summary');
  if (error) throw mapDbError(error);
  return data;
}
