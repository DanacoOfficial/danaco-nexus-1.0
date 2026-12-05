// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/external-accounts/schemas.ts
// Responsibility:   Implements schemas.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { accountSettingsSchemas } from '@nexus-mail/mail-connectors';
import { z } from 'zod';

const displayName = z.string().trim().min(1).max(100).optional();
const endpoint = accountSettingsSchemas.imap.shape.imap;

export const PasswordAccountSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('imap'),
    email: z.email(),
    displayName,
    username: z.string().min(1).max(320),
    password: z.string().min(1).max(1024),
    imap: endpoint,
    smtp: endpoint,
  }),
  z.object({
    kind: z.literal('ews'),
    email: z.email(),
    displayName,
    username: z.string().min(1).max(320),
    password: z.string().min(1).max(1024),
    url: z.url({ protocol: /^https$/ }).max(2000),
  }),
]);
export type PasswordAccountInput = z.output<typeof PasswordAccountSchema>;

export const DiscoveryQuerySchema = z.object({ email: z.email().max(320) });

export const OAuthStartSchema = z.object({
  provider: z.enum(['google', 'microsoft']),
  loginHint: z.email().max(320).optional(),
});

export const OAuthCompleteSchema = z.object({
  state: z.string().min(16).max(200),
  code: z.string().min(1).max(4000),
});

export const OAuthCancelSchema = z.object({ state: z.string().min(16).max(200) });

export const PasswordUpdateSchema = z.object({ password: z.string().min(1).max(1024) });
export const RenameSchema = z.object({ displayName: z.string().trim().min(1).max(100) });

const flag = z
  .enum(['true', 'false'])
  .optional()
  .transform((value) => value === 'true');

export const MessageListQuerySchema = z.object({
  folderId: z.string().min(1).max(1000),
  cursor: z.string().min(1).max(4000).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  search: z.string().trim().min(1).max(200).optional(),
  unreadOnly: flag,
});

export const MessageOpenQuerySchema = z.object({ folderId: z.string().min(1).max(1000) });

export const ActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('mark-read') }),
  z.object({ type: z.literal('mark-unread') }),
  z.object({ type: z.literal('flag') }),
  z.object({ type: z.literal('unflag') }),
  z.object({ type: z.literal('archive') }),
  z.object({ type: z.literal('trash') }),
  z.object({ type: z.literal('move'), folderId: z.string().min(1).max(1000) }),
]);

export const ActionBodySchema = z.object({
  folderId: z.string().min(1).max(1000),
  ids: z.array(z.string().min(1).max(1000)).min(1).max(100),
  action: ActionSchema,
});

const address = z.object({ name: z.string().max(200).optional(), email: z.email().max(320) });

export const SendBodySchema = z.object({
  to: z.array(address).min(1).max(100),
  cc: z.array(address).max(100).default([]),
  bcc: z.array(address).max(100).default([]),
  subject: z.string().max(998),
  text: z.string().max(2_000_000),
  html: z.string().max(5_000_000).optional(),
  inReplyTo: z.string().max(998).optional(),
  references: z.array(z.string().max(998)).max(50).optional(),
});

export const UnifiedQuerySchema = z.object({
  accounts: z
    .string()
    .max(2000)
    .optional()
    .transform((value) => value?.split(',').filter(Boolean)),
  cursor: z.string().min(1).max(8000).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  search: z.string().trim().min(1).max(200).optional(),
  unreadOnly: flag,
});

export const UnifiedActionBodySchema = z.object({
  items: z
    .array(
      z.object({
        accountId: z.uuid(),
        folderId: z.string().min(1).max(1000),
        id: z.string().min(1).max(1000),
      }),
    )
    .min(1)
    .max(100),
  action: ActionSchema,
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
