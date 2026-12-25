import pg from 'pg';

let pool;

export function getPool() {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) throw new Error('DATABASE_URL is missing');

  pool = new pg.Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: true,
  });
  pool.on('error', error => console.error('PostgreSQL pool error:', error.code));
  return pool;
}

export async function closePool() {
  await pool?.end();
  pool = undefined;
}
