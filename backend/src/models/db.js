import pg from 'pg';
import { config } from '../config/index.js';

let pool = null;

// Returns the shared connection pool, or null when DATABASE_URL is not set.
export function getPool() {
  if (!config.db.url) return null;
  if (!pool) {
    pool = new pg.Pool({
      connectionString: config.db.url,
      // Supabase requires SSL. Its certificate is not in Node's default CA list,
      // so verification is relaxed here; pin Supabase's CA certificate before production.
      ssl: config.db.ssl ? { rejectUnauthorized: false } : false,
      max: 10,
    });
  }
  return pool;
}

// Always use parameterized queries: query('SELECT * FROM x WHERE id = $1', [id]).
export async function query(text, params) {
  const activePool = getPool();
  if (!activePool) throw new Error('Database is not configured (DATABASE_URL missing)');
  return activePool.query(text, params);
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
