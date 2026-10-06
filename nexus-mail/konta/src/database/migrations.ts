import { type Kysely, sql } from 'kysely';
import type { Migration, MigrationProvider } from 'kysely/migration';

/**
 * Schema migrations, applied in key order. A migration is never edited after release: changes go into a
 * new entry (expand, migrate, contract).
 */
export const MIGRATIONS: Record<string, Migration> = {
  '2026-09-29-001-initial': {
    async up(db: Kysely<unknown>): Promise<void> {
      await sql`CREATE EXTENSION IF NOT EXISTS pgcrypto`.execute(db);

      await db.schema
        .createTable('organizations')
        .addColumn('id', 'uuid', (column) => column.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('name', 'text', (column) => column.notNull())
        .addColumn('slug', 'text', (column) => column.notNull().unique())
        .addColumn('mfa_required', 'boolean', (column) => column.notNull().defaultTo(false))
        .addColumn('password_min_length', 'integer', (column) => column.notNull().defaultTo(12))
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .execute();

      await db.schema
        .createTable('users')
        .addColumn('id', 'uuid', (column) => column.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('email', 'text', (column) => column.notNull())
        .addColumn('email_verified_at', 'timestamptz')
        .addColumn('display_name', 'text', (column) => column.notNull())
        .addColumn('password_hash', 'text')
        .addColumn('password_changed_at', 'timestamptz')
        .addColumn('status', 'text', (column) =>
          column.notNull().check(sql`status IN ('pending', 'active', 'disabled', 'deletion_scheduled')`),
        )
        .addColumn('locale', 'text', (column) => column.notNull().defaultTo('pl-PL'))
        .addColumn('time_zone', 'text', (column) => column.notNull().defaultTo('Europe/Warsaw'))
        .addColumn('organization_id', 'uuid', (column) =>
          column.references('organizations.id').onDelete('set null'),
        )
        .addColumn('roles', sql`text[]`, (column) => column.notNull().defaultTo(sql`'{}'::text[]`))
        .addColumn('failed_login_count', 'integer', (column) => column.notNull().defaultTo(0))
        .addColumn('locked_until', 'timestamptz')
        .addColumn('deletion_scheduled_for', 'timestamptz')
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .addColumn('updated_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .execute();
      await sql`CREATE UNIQUE INDEX users_email_key ON users (lower(email))`.execute(db);

      await db.schema
        .createTable('verification_tokens')
        .addColumn('id', 'uuid', (column) => column.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('user_id', 'uuid', (column) => column.notNull().references('users.id').onDelete('cascade'))
        .addColumn('purpose', 'text', (column) =>
          column.notNull().check(sql`purpose IN ('email_verification', 'password_reset', 'email_change')`),
        )
        .addColumn('token_hash', 'text', (column) => column.notNull().unique())
        .addColumn('new_email', 'text')
        .addColumn('expires_at', 'timestamptz', (column) => column.notNull())
        .addColumn('consumed_at', 'timestamptz')
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .execute();
      await db.schema
        .createIndex('verification_tokens_user')
        .on('verification_tokens')
        .columns(['user_id', 'purpose'])
        .execute();

      await db.schema
        .createTable('totp_credentials')
        .addColumn('user_id', 'uuid', (column) =>
          column.primaryKey().references('users.id').onDelete('cascade'),
        )
        .addColumn('secret_encrypted', 'text', (column) => column.notNull())
        .addColumn('confirmed_at', 'timestamptz')
        .addColumn('last_used_step', 'bigint')
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .execute();

      await db.schema
        .createTable('backup_codes')
        .addColumn('id', 'uuid', (column) => column.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('user_id', 'uuid', (column) => column.notNull().references('users.id').onDelete('cascade'))
        .addColumn('code_hash', 'text', (column) => column.notNull())
        .addColumn('used_at', 'timestamptz')
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .execute();
      await db.schema.createIndex('backup_codes_user').on('backup_codes').column('user_id').execute();

      await db.schema
        .createTable('webauthn_credentials')
        .addColumn('id', 'text', (column) => column.primaryKey())
        .addColumn('user_id', 'uuid', (column) => column.notNull().references('users.id').onDelete('cascade'))
        .addColumn('public_key', 'text', (column) => column.notNull())
        .addColumn('counter', 'bigint', (column) => column.notNull().defaultTo(0))
        .addColumn('transports', sql`text[]`, (column) => column.notNull().defaultTo(sql`'{}'::text[]`))
        .addColumn('device_type', 'text', (column) => column.notNull())
        .addColumn('backed_up', 'boolean', (column) => column.notNull())
        .addColumn('aaguid', 'text')
        .addColumn('name', 'text', (column) => column.notNull())
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .addColumn('last_used_at', 'timestamptz')
        .execute();
      await db.schema
        .createIndex('webauthn_credentials_user')
        .on('webauthn_credentials')
        .column('user_id')
        .execute();

      await db.schema
        .createTable('devices')
        .addColumn('id', 'uuid', (column) => column.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('user_id', 'uuid', (column) => column.notNull().references('users.id').onDelete('cascade'))
        .addColumn('session_uid', 'text', (column) => column.notNull().unique())
        .addColumn('user_agent', 'text', (column) => column.notNull())
        .addColumn('ip_address', 'text', (column) => column.notNull())
        .addColumn('authentication_methods', sql`text[]`, (column) => column.notNull())
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .addColumn('last_seen_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .addColumn('revoked_at', 'timestamptz')
        .execute();
      await db.schema.createIndex('devices_user').on('devices').column('user_id').execute();

      await db.schema
        .createTable('oidc_payloads')
        .addColumn('id', 'text', (column) => column.notNull())
        .addColumn('kind', 'text', (column) => column.notNull())
        .addColumn('payload', 'jsonb', (column) => column.notNull())
        .addColumn('grant_id', 'text')
        .addColumn('user_code', 'text')
        .addColumn('uid', 'text')
        .addColumn('expires_at', 'timestamptz')
        .addColumn('consumed_at', 'timestamptz')
        .addPrimaryKeyConstraint('oidc_payloads_pkey', ['id', 'kind'])
        .execute();
      await db.schema.createIndex('oidc_payloads_grant').on('oidc_payloads').column('grant_id').execute();
      await db.schema.createIndex('oidc_payloads_uid').on('oidc_payloads').column('uid').execute();
      await db.schema
        .createIndex('oidc_payloads_user_code')
        .on('oidc_payloads')
        .column('user_code')
        .execute();
      await db.schema.createIndex('oidc_payloads_expires').on('oidc_payloads').column('expires_at').execute();

      await db.schema
        .createTable('signing_keys')
        .addColumn('kid', 'text', (column) => column.primaryKey())
        .addColumn('algorithm', 'text', (column) => column.notNull())
        .addColumn('private_jwk_encrypted', 'text', (column) => column.notNull())
        .addColumn('public_jwk', 'jsonb', (column) => column.notNull())
        .addColumn('state', 'text', (column) =>
          column.notNull().check(sql`state IN ('next', 'current', 'retired')`),
        )
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .addColumn('activated_at', 'timestamptz')
        .addColumn('retired_at', 'timestamptz')
        .execute();

      await db.schema
        .createTable('oidc_clients')
        .addColumn('client_id', 'text', (column) => column.primaryKey())
        .addColumn('metadata', 'jsonb', (column) => column.notNull())
        .addColumn('first_party', 'boolean', (column) => column.notNull().defaultTo(false))
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .execute();

      await db.schema
        .createTable('federation_providers')
        .addColumn('id', 'uuid', (column) => column.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('organization_id', 'uuid', (column) =>
          column.notNull().references('organizations.id').onDelete('cascade'),
        )
        .addColumn('protocol', 'text', (column) => column.notNull().check(sql`protocol IN ('oidc', 'saml')`))
        .addColumn('name', 'text', (column) => column.notNull())
        .addColumn('email_domains', sql`text[]`, (column) => column.notNull())
        .addColumn('settings_encrypted', 'text', (column) => column.notNull())
        .addColumn('enabled', 'boolean', (column) => column.notNull().defaultTo(true))
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .execute();

      await db.schema
        .createTable('federated_identities')
        .addColumn('provider_id', 'uuid', (column) =>
          column.notNull().references('federation_providers.id').onDelete('cascade'),
        )
        .addColumn('subject', 'text', (column) => column.notNull())
        .addColumn('user_id', 'uuid', (column) => column.notNull().references('users.id').onDelete('cascade'))
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .addPrimaryKeyConstraint('federated_identities_pkey', ['provider_id', 'subject'])
        .execute();

      await db.schema
        .createTable('security_events')
        .addColumn('id', 'bigserial', (column) => column.primaryKey())
        .addColumn('user_id', 'uuid', (column) => column.references('users.id').onDelete('set null'))
        .addColumn('type', 'text', (column) => column.notNull())
        .addColumn('ip_address', 'text')
        .addColumn('user_agent', 'text')
        .addColumn('details', 'jsonb', (column) => column.notNull().defaultTo(sql`'{}'::jsonb`))
        .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
        .execute();
      await db.schema
        .createIndex('security_events_user')
        .on('security_events')
        .columns(['user_id', 'created_at'])
        .execute();
    },
    down(): Promise<void> {
      return Promise.reject(new Error('The initial schema is not reversible; restore from backup instead.'));
    },
  },
  /** Mailbox address used to sign in to mail (ADR-0022); distinct from the contact address. */
  '2026-09-30-001-mail-address': {
    async up(db: Kysely<unknown>): Promise<void> {
      await db.schema.alterTable('users').addColumn('mail_address', 'text').execute();
      await sql`CREATE UNIQUE INDEX users_mail_address ON users (lower(mail_address))`.execute(db);
    },
    async down(db: Kysely<unknown>): Promise<void> {
      await db.schema.dropIndex('users_mail_address').execute();
      await db.schema.alterTable('users').dropColumn('mail_address').execute();
    },
  },
};

export class StaticMigrationProvider implements MigrationProvider {
  getMigrations(): Promise<Record<string, Migration>> {
    return Promise.resolve(MIGRATIONS);
  }
}
