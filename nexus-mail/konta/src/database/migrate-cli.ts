#!/usr/bin/env node
import { createDatabase, migrateToLatest } from './database.js';

/* v8 ignore start */
const url = process.env['DATABASE_URL'];
if (!url) {
  process.stderr.write('DATABASE_URL is required\n');
  process.exit(2);
}
const db = createDatabase(url, 2);
try {
  const applied = await migrateToLatest(db);
  process.stdout.write(applied.length > 0 ? `applied: ${applied.join(', ')}\n` : 'schema is up to date\n');
} finally {
  await db.destroy();
}
/* v8 ignore stop */
