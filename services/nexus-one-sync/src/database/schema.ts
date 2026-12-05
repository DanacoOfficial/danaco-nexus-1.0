// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/database/schema.ts
// Responsibility:   Implements schema.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { sql } from 'drizzle-orm';
import {
  bigint,
  bigserial,
  boolean,
  customType,
  index,
  inet,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
const citext = customType<{ data: string }>({ dataType: () => 'citext' });
const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
};

export const account = pgSchema('account');

export const accountStatus = account.enum('account_status', [
  'active',
  'locked',
  'pending_deletion',
]);
/** Plan codes of the Nexus Home catalog (`KATALOG` of Home), the only place plans are defined. */
export const plan = account.enum('plan', [
  'free',
  'standard',
  'premium',
  'professional',
  'ultra',
  'bez_limitu',
]);
export const subscriptionStatus = account.enum('subscription_status', [
  'active',
  'past_due',
  'canceled',
]);
export const emailTokenPurpose = account.enum('email_token_purpose', [
  'verify_email',
  'reset_password',
]);
export const ssoProtocol = account.enum('sso_protocol', ['oidc', 'saml']);
export const orgRole = account.enum('org_role', ['owner', 'admin', 'member']);
export const exportStatus = account.enum('export_status', ['pending', 'ready', 'expired']);

export const accounts = account.table(
  'accounts',
  {
    id: uuid('id').primaryKey(),
    email: citext('email').notNull(),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    passwordHash: text('password_hash'),
    displayName: text('display_name').notNull(),
    avatarFileId: uuid('avatar_file_id'),
    locale: text('locale').notNull().default('en'),
    status: accountStatus('status').notNull().default('active'),
    failedLoginCount: integer('failed_login_count').notNull().default(0),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    deletionScheduledAt: timestamp('deletion_scheduled_at', { withTimezone: true }),
    homeRegion: text('home_region').notNull(),
    ...timestamps,
  },
  (t) => [uniqueIndex('accounts_email_key').on(t.email)],
);

export const emailTokens = account.table(
  'email_tokens',
  {
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    tokenHash: bytea('token_hash').notNull(),
    purpose: emailTokenPurpose('purpose').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('email_tokens_hash_key').on(t.tokenHash),
    index('email_tokens_account_idx').on(t.accountId),
  ],
);

export const externalIdentities = account.table(
  'external_identities',
  {
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    subject: text('subject').notNull(),
    email: citext('email'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('external_identities_provider_subject_key').on(t.provider, t.subject),
    index('external_identities_account_idx').on(t.accountId),
  ],
);

export const organizations = account.table(
  'organizations',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    domain: citext('domain').notNull(),
    /** Value the organization publishes as DNS TXT "nexus-verification=<token>" to prove domain ownership. */
    domainVerificationToken: text('domain_verification_token').notNull(),
    domainVerifiedAt: timestamp('domain_verified_at', { withTimezone: true }),
    ssoProtocol: ssoProtocol('sso_protocol'),
    ssoConfig: bytea('sso_config'),
    ...timestamps,
  },
  (t) => [uniqueIndex('organizations_domain_key').on(t.domain)],
);

export const organizationMembers = account.table(
  'organization_members',
  {
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    role: orgRole('role').notNull().default('member'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.accountId] }),
    index('organization_members_account_idx').on(t.accountId),
  ],
);

export const totpCredentials = account.table('totp_credentials', {
  accountId: uuid('account_id')
    .primaryKey()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  secret: bytea('secret').notNull(),
  confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const backupCodes = account.table(
  'backup_codes',
  {
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    codeHash: bytea('code_hash').notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
  },
  (t) => [index('backup_codes_account_idx').on(t.accountId)],
);

export const webauthnCredentials = account.table(
  'webauthn_credentials',
  {
    id: text('id').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    publicKey: bytea('public_key').notNull(),
    signCount: bigint('sign_count', { mode: 'number' }).notNull().default(0),
    transports: text('transports')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    backupEligible: boolean('backup_eligible').notNull().default(false),
    backupState: boolean('backup_state').notNull().default(false),
    name: text('name').notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('webauthn_credentials_account_idx').on(t.accountId)],
);

export const devices = account.table(
  'devices',
  {
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    platform: text('platform').notNull(),
    clientVersion: text('client_version'),
    syncCacheGuid: text('sync_cache_guid'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('devices_account_idx').on(t.accountId),
    uniqueIndex('devices_account_cache_guid_key').on(t.accountId, t.syncCacheGuid),
  ],
);

export const sessions = account.table(
  'sessions',
  {
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    deviceId: uuid('device_id').references(() => devices.id, { onDelete: 'set null' }),
    clientId: text('client_id').notNull(),
    amr: text('amr').array().notNull(),
    ip: inet('ip'),
    userAgent: text('user_agent'),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }).notNull().defaultNow(),
    idleExpiresAt: timestamp('idle_expires_at', { withTimezone: true }).notNull(),
    absoluteExpiresAt: timestamp('absolute_expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('sessions_account_idx').on(t.accountId)],
);

export const refreshTokens = account.table(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id').notNull(),
    tokenHash: bytea('token_hash').notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('refresh_tokens_hash_key').on(t.tokenHash),
    index('refresh_tokens_family_idx').on(t.familyId),
  ],
);

export const signingKeys = account.table('signing_keys', {
  kid: text('kid').primaryKey(),
  privateKey: bytea('private_key').notNull(),
  publicJwk: jsonb('public_jwk').notNull(),
  activatesAt: timestamp('activates_at', { withTimezone: true }).notNull(),
  retiresAt: timestamp('retires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const subscriptions = account.table('subscriptions', {
  accountId: uuid('account_id')
    .primaryKey()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  plan: plan('plan').notNull().default('free'),
  status: subscriptionStatus('status').notNull().default('active'),
  provider: text('provider'),
  providerCustomerId: text('provider_customer_id'),
  providerSubscriptionId: text('provider_subscription_id'),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  ...timestamps,
});

export const auditEvents = account.table(
  'audit_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    ip: inet('ip'),
    userAgent: text('user_agent'),
    details: jsonb('details')
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('audit_events_account_created_idx').on(t.accountId, t.createdAt)],
);

export const dataExports = account.table(
  'data_exports',
  {
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    status: exportStatus('status').notNull().default('pending'),
    content: jsonb('content'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('data_exports_account_idx').on(t.accountId)],
);

/** Authorization codes of the browser OAuth client (ADR-0019); single use, 60 s lifetime. */
export const authorizationCodes = account.table('authorization_codes', {
  codeHash: bytea('code_hash').primaryKey(),
  accountId: uuid('account_id')
    .notNull()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  clientId: text('client_id').notNull(),
  redirectUri: text('redirect_uri').notNull(),
  codeChallenge: text('code_challenge').notNull(),
  scope: text('scope').notNull(),
  amr: text('amr').array().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const familyFilterMode = account.enum('family_filter_mode', ['blocklist', 'allowlist']);

/** Invitations a parent gives a child to link accounts (ADR-0033); single use, short-lived. */
export const familyInvites = account.table(
  'family_invites',
  {
    codeHash: bytea('code_hash').primaryKey(),
    parentAccountId: uuid('parent_account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('family_invites_parent_idx').on(t.parentAccountId)],
);

export const familyLinks = account.table(
  'family_links',
  {
    parentAccountId: uuid('parent_account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    childAccountId: uuid('child_account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.parentAccountId, t.childAccountId] }),
    index('family_links_child_idx').on(t.childAccountId),
  ],
);

/**
 * Source of truth of a child's content filter (ADR-0033). The browser reads it from preferences
 * the server writes into the child's sync store, rebuilt from here whenever the store is reset.
 */
export const familyFilters = account.table('family_filters', {
  childAccountId: uuid('child_account_id')
    .primaryKey()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  mode: familyFilterMode('mode').notNull().default('blocklist'),
  allowedHosts: text('allowed_hosts')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  blockedHosts: text('blocked_hosts')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  ...timestamps,
});

export const sync = pgSchema('sync');

export const syncStores = sync.table('stores', {
  accountId: uuid('account_id')
    .primaryKey()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  birthday: text('birthday').notNull(),
  nextVersion: bigint('next_version', { mode: 'bigint' })
    .notNull()
    .default(sql`1`),
  /** Keystore key (protocol requirement, ADR-0021), encrypted with the key-encryption key. */
  keystoreKey: bytea('keystore_key').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const syncEntities = sync.table(
  'entities',
  {
    accountId: uuid('account_id')
      .notNull()
      .references(() => syncStores.accountId, { onDelete: 'cascade' }),
    idString: text('id_string').notNull(),
    dataType: integer('data_type').notNull(),
    clientTagHash: text('client_tag_hash'),
    parentIdString: text('parent_id_string'),
    serverDefinedUniqueTag: text('server_defined_unique_tag'),
    version: bigint('version', { mode: 'bigint' }).notNull(),
    ctime: bigint('ctime', { mode: 'bigint' }).notNull(),
    mtime: bigint('mtime', { mode: 'bigint' }).notNull(),
    name: text('name').notNull().default(''),
    deleted: boolean('deleted').notNull().default(false),
    folder: boolean('folder').notNull().default(false),
    uniquePosition: bytea('unique_position'),
    specifics: bytea('specifics').notNull(),
    originatorCacheGuid: text('originator_cache_guid'),
    originatorClientItemId: text('originator_client_item_id'),
  },
  (t) => [
    primaryKey({ columns: [t.accountId, t.idString] }),
    index('entities_updates_idx').on(t.accountId, t.dataType, t.version),
    uniqueIndex('entities_client_tag_key')
      .on(t.accountId, t.dataType, t.clientTagHash)
      .where(sql`${t.clientTagHash} is not null`),
  ],
);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
