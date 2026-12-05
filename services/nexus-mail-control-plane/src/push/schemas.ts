// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/push/schemas.ts
// Responsibility:   Implements schemas.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { z } from 'zod';

export const RegisterDeviceSchema = z.object({
  platform: z.enum(['android', 'ios']),
  /** FCM registration token or APNs device token, as the platform gave it. */
  token: z.string().min(16).max(4096),
  /** The `deviceClientId` the app also gives the JMAP push subscription. */
  deviceClientId: z.string().min(1).max(200),
  /** Language of the fixed notification text; Polish unless the app says otherwise. */
  locale: z.enum(['pl', 'en']).default('pl'),
});

/** The part of a JMAP push message (RFC 8620 §7.1, §7.2.2) this service reads. */
export const PushMessageSchema = z.union([
  z.object({
    '@type': z.literal('PushVerification'),
    pushSubscriptionId: z.string().min(1).max(200),
    verificationCode: z.string().min(1).max(512),
  }),
  z.object({
    '@type': z.literal('StateChange'),
    changed: z.record(z.string(), z.record(z.string(), z.string())),
  }),
]);

export type PushMessage = z.infer<typeof PushMessageSchema>;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
