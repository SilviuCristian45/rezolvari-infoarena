import { readFile } from 'node:fs/promises';
import { db } from './db.js';

try {
  const schema = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  const seed = await readFile(new URL('../seed.sql', import.meta.url), 'utf8');
  const python = await readFile(new URL('../migrations/python-backfill.sql', import.meta.url), 'utf8');
  const school = await readFile(new URL('../migrations/cpp-school.sql', import.meta.url), 'utf8');
  await db.query('BEGIN; SELECT pg_advisory_xact_lock(928421);\n' + schema + '\n' + seed + '\n' + python + '\n' + school + '\nCOMMIT;');
  console.log('Schema și datele inițiale sunt gata.');
} finally {
  await db.end();
}
