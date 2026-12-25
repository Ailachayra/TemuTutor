import pg from 'pg';

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing. Copy .env.example to .env and configure Neon.');
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Neon connection strings require TLS. The connection string should retain
  // sslmode=require (and channel_binding=require when provided by Neon).
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

pool.on('error', (error) => {
  console.error('Unexpected idle PostgreSQL client error:', error.message);
});

export async function query(text, params = []) {
  return pool.query(text, params);
}
