import { sql } from 'drizzle-orm';
import {
  bigint,
  customType,
  index,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
const createdAt = timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const cloud = pgSchema('cloud');

export const nodeKind = cloud.enum('node_kind', ['folder', 'file']);
export const scanStatus = cloud.enum('scan_status', ['pending', 'clean', 'infected', 'unscanned']);
export const uploadKind = cloud.enum('upload_kind', ['file', 'backup']);
export const sharePermission = cloud.enum('share_permission', ['view', 'download', 'edit']);

/** Per-account data-encryption key, wrapped with the key-encryption key (envelope encryption). */
export const accountKeys = cloud.table('account_keys', {
  accountId: uuid('account_id').primaryKey(),
  wrappedDek: bytea('wrapped_dek').notNull(),
  createdAt,
});

/** Storage accounting; reservations cover uploads in progress so parallel uploads cannot overrun. */
export const usage = cloud.table('usage', {
  accountId: uuid('account_id').primaryKey(),
  bytesUsed: bigint('bytes_used', { mode: 'number' }).notNull().default(0),
  bytesReserved: bigint('bytes_reserved', { mode: 'number' }).notNull().default(0),
});

export const nodes = cloud.table(
  'nodes',
  {
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id').notNull(),
    /** Null only for the account's root folder. */
    parentId: uuid('parent_id'),
    kind: nodeKind('kind').notNull(),
    name: text('name').notNull(),
    currentVersionId: uuid('current_version_id'),
    mimeType: text('mime_type'),
    size: bigint('size', { mode: 'number' }).notNull().default(0),
    trashedAt: timestamp('trashed_at', { withTimezone: true }),
    /** The node whose deletion moved this one to the trash (restoring it restores the subtree). */
    trashRootId: uuid('trash_root_id'),
    createdAt,
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('nodes_children_idx').on(t.accountId, t.parentId),
    index('nodes_trash_idx').on(t.accountId, t.trashRootId),
    uniqueIndex('nodes_root_key')
      .on(t.accountId)
      .where(sql`${t.parentId} is null`),
    uniqueIndex('nodes_name_key')
      .on(t.accountId, t.parentId, sql`lower(${t.name})`)
      .where(sql`${t.trashedAt} is null and ${t.parentId} is not null`),
  ],
);

export const fileVersions = cloud.table(
  'file_versions',
  {
    id: uuid('id').primaryKey(),
    nodeId: uuid('node_id')
      .notNull()
      .references(() => nodes.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id').notNull(),
    versionNo: integer('version_no').notNull(),
    objectKey: text('object_key').notNull(),
    /** Random prefix of the per-segment AES-GCM nonces of this object. */
    noncePrefix: bytea('nonce_prefix').notNull(),
    size: bigint('size', { mode: 'number' }).notNull(),
    sha256: bytea('sha256'),
    scanStatus: scanStatus('scan_status').notNull().default('pending'),
    scanDetail: text('scan_detail'),
    createdAt,
  },
  (t) => [
    uniqueIndex('file_versions_node_version_key').on(t.nodeId, t.versionNo),
    index('file_versions_scan_idx').on(t.scanStatus, t.createdAt),
  ],
);

/** tus 1.0 uploads backed by S3 multipart uploads. */
export const uploads = cloud.table(
  'uploads',
  {
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id').notNull(),
    kind: uploadKind('kind').notNull(),
    parentId: uuid('parent_id'),
    /** Existing file receiving a new version (null creates a file or replaces by name). */
    nodeId: uuid('node_id'),
    name: text('name').notNull(),
    mimeType: text('mime_type'),
    metadata: jsonb('metadata').$type<Record<string, string>>().notNull().default({}),
    length: bigint('length', { mode: 'number' }).notNull(),
    offset: bigint('offset', { mode: 'number' }).notNull().default(0),
    /** Plaintext bytes already encrypted and uploaded as parts (a multiple of the segment size). */
    sealedBytes: bigint('sealed_bytes', { mode: 'number' }).notNull().default(0),
    /** Received bytes not yet sealed into a part, encrypted with the account key. */
    tail: bytea('tail'),
    objectKey: text('object_key').notNull(),
    noncePrefix: bytea('nonce_prefix').notNull(),
    s3UploadId: text('s3_upload_id').notNull(),
    parts: jsonb('parts').$type<{ partNumber: number; etag: string }[]>().notNull().default([]),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt,
  },
  (t) => [
    index('uploads_account_idx').on(t.accountId),
    index('uploads_expiry_idx').on(t.expiresAt),
  ],
);

export const shares = cloud.table(
  'shares',
  {
    id: uuid('id').primaryKey(),
    nodeId: uuid('node_id')
      .notNull()
      .references(() => nodes.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id').notNull(),
    tokenHash: bytea('token_hash').notNull(),
    permission: sharePermission('permission').notNull(),
    /** The owner's plan when the link was created; limits uploads through an "edit" link. */
    ownerPlan: text('owner_plan').notNull().default('free'),
    passwordHash: text('password_hash'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt,
  },
  (t) => [uniqueIndex('shares_token_key').on(t.tokenHash), index('shares_node_idx').on(t.nodeId)],
);

/** Browser profile backups (encrypted archives created by Nexus One). */
export const backups = cloud.table(
  'backups',
  {
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id').notNull(),
    deviceName: text('device_name').notNull(),
    profileName: text('profile_name').notNull(),
    objectKey: text('object_key').notNull(),
    noncePrefix: bytea('nonce_prefix').notNull(),
    size: bigint('size', { mode: 'number' }).notNull(),
    createdAt,
  },
  (t) => [index('backups_account_idx').on(t.accountId, t.createdAt)],
);

/** Account avatars: public images, stored as processed by Nexus Account. */
export const avatars = cloud.table('avatars', {
  accountId: uuid('account_id').primaryKey(),
  fileId: uuid('file_id').notNull(),
  objectKey: text('object_key').notNull(),
  contentType: text('content_type').notNull(),
  size: bigint('size', { mode: 'number' }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
