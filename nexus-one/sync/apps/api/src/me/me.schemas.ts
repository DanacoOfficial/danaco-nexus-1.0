import { z } from 'zod';

/** Response contracts of /v1/me; the portal client is generated from them through OpenAPI. */
const isoDate = z.iso.datetime();

export const profileSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  emailVerified: z.boolean(),
  displayName: z.string(),
  locale: z.string(),
  avatarFileId: z.uuid().nullable(),
  hasPassword: z.boolean(),
  status: z.enum(['active', 'locked', 'pending_deletion']),
  deletionScheduledAt: isoDate.nullable(),
  createdAt: isoDate,
});

export const meSchema = profileSchema.extend({
  plan: z.string(),
  mfa: z.object({
    totp: z.boolean(),
    passkeys: z.number().int(),
    backupCodesRemaining: z.number().int(),
  }),
});

export const totpSetupSchema = z.object({
  otpauthUri: z.string(),
  qrCodeDataUrl: z.string(),
  secret: z.string(),
});

export const backupCodesSchema = z.object({ backupCodes: z.array(z.string()) });

export const passkeySchema = z.object({
  id: z.string(),
  name: z.string(),
  transports: z.array(z.string()),
  backupEligible: z.boolean(),
  backupState: z.boolean(),
  createdAt: isoDate,
  lastUsedAt: isoDate.nullable(),
});

export const sessionSchema = z.object({
  id: z.uuid(),
  current: z.boolean(),
  clientId: z.string(),
  amr: z.array(z.string()),
  ip: z.string().nullable(),
  userAgent: z.string().nullable(),
  device: z.object({ name: z.string(), platform: z.string() }).nullable(),
  createdAt: isoDate,
  lastUsedAt: isoDate,
});

export const deviceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  platform: z.string(),
  clientVersion: z.string().nullable(),
  lastSeenAt: isoDate,
  createdAt: isoDate,
});

export const auditEventSchema = z.object({
  id: z.number().int(),
  type: z.string(),
  ip: z.string().nullable(),
  userAgent: z.string().nullable(),
  details: z.record(z.string(), z.unknown()),
  createdAt: isoDate,
});

export const itemsOf = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item) });
