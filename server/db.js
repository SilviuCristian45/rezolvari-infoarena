import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

dotenv.config({ path: fileURLToPath(new URL('.env', import.meta.url)) });
if (!process.env.DATABASE_URL) throw new Error('Configurează DATABASE_URL în server/.env.');

const connectionString = new URL(process.env.DATABASE_URL);
for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) connectionString.searchParams.delete(key);

export const db = new pg.Pool({
  connectionString: connectionString.href,
  ssl: process.env.DB_SSL === 'true',
  max: 5,
  connectionTimeoutMillis: 5000,
  statement_timeout: 8000
});
db.on('error', error => console.error(error));
