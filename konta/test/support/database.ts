import { sql, type Kysely } from 'kysely';
import { inject } from 'vitest';
import { createDatabase } from '../../src/database/database.js';
import type { Database } from '../../src/database/schema.js';

export function testDatabase(): Kysely<Database> {
  return createDatabase(inject('databaseUrl'), 5);
}

const TABLES = [
  'security_events',
  'federated_identities',
  'federation_providers',
  'oidc_clients',
  'signing_keys',
  'oidc_payloads',
  'devices',
  'webauthn_credentials',
  'backup_codes',
  'totp_credentials',
  'verification_tokens',
  'users',
  'organizations',
];

export async function truncateAll(db: Kysely<Database>): Promise<void> {
  await sql.raw(`TRUNCATE ${TABLES.join(', ')} RESTART IDENTITY CASCADE`).execute(db);
}
