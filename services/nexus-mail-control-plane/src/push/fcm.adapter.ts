// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/push/fcm.adapter.ts
// Responsibility:   Implements fcm.adapter.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { importPKCS8, SignJWT } from 'jose';
import { z } from 'zod';
import {
  type HttpPost,
  NOTICE_TEXT,
  type PushAdapter,
  type PushNotice,
  type PushOutcome,
} from './adapter.js';

const ServiceAccount = z.object({
  project_id: z.string().min(1),
  client_email: z.string().min(3),
  private_key: z.string().includes('-----BEGIN PRIVATE KEY-----'),
  token_uri: z.url().default('https://oauth2.googleapis.com/token'),
});

export type FcmServiceAccount = z.infer<typeof ServiceAccount>;

export function parseServiceAccount(json: string): FcmServiceAccount {
  return ServiceAccount.parse(JSON.parse(json));
}

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
/** Android channel the app creates for mail (`MAIL_CHANNEL` of the mobile app). */
const CHANNEL = 'mail';

/**
 * Firebase Cloud Messaging, HTTP v1 API: an OAuth 2.0 access token obtained with a signed assertion of the
 * service account, then `projects/{id}/messages:send`. The message holds only the fixed text and the count.
 */
export class FcmAdapter implements PushAdapter {
  readonly platform = 'android';
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly account: FcmServiceAccount,
    private readonly post: HttpPost,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private async accessToken(): Promise<string | null> {
    const nowMs = this.now().getTime();
    if (this.token && this.token.expiresAt - 60_000 > nowMs) return this.token.value;
    const issued = Math.floor(nowMs / 1000);
    const assertion = await new SignJWT({ scope: SCOPE })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(this.account.client_email)
      .setSubject(this.account.client_email)
      .setAudience(this.account.token_uri)
      .setIssuedAt(issued)
      .setExpirationTime(issued + 3600)
      .sign(await importPKCS8(this.account.private_key, 'RS256'));
    const response = await this.post(
      this.account.token_uri,
      { 'content-type': 'application/x-www-form-urlencoded' },
      new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }).toString(),
    );
    if (response.status !== 200) return null;
    const parsed = z
      .object({ access_token: z.string().min(1), expires_in: z.number().int().positive() })
      .safeParse(JSON.parse(response.body));
    if (!parsed.success) return null;
    this.token = { value: parsed.data.access_token, expiresAt: nowMs + parsed.data.expires_in * 1000 };
    return this.token.value;
  }

  async send(deviceToken: string, notice: PushNotice): Promise<PushOutcome> {
    const bearer = await this.accessToken();
    if (bearer === null) return 'failed';
    const text = NOTICE_TEXT[notice.locale];
    const response = await this.post(
      `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(this.account.project_id)}/messages:send`,
      { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
      JSON.stringify({
        message: {
          token: deviceToken,
          notification: { title: text.title, body: text[notice.kind] },
          data: { kind: notice.kind, count: String(notice.count) },
          android: {
            priority: 'HIGH',
            collapse_key: 'mail',
            ttl: '3600s',
            notification: { channel_id: CHANNEL },
          },
        },
      }),
    );
    if (response.status === 200) return 'sent';
    // A token the platform no longer knows (app removed, token rotated) answers 404 with the status UNREGISTERED.
    if (response.status === 404 || /UNREGISTERED/.test(response.body)) return 'invalid-token';
    return 'failed';
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
