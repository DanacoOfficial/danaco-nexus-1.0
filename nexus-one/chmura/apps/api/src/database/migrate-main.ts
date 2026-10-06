import { runMigrations } from './migrate.js';

/** Kubernetes Job entry point (Helm pre-upgrade hook). */
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
await runMigrations(url);
