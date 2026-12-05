// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/push/apns.adapter.ts
// Responsibility:   Implements apns.adapter.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { importPKCS8, SignJWT } from 'jose';
import {
  NOTICE_TEXT,
  type HttpPost,
  type PushAdapter,
  type PushNotice,
  type PushOutcome,
} from './adapter.js';

export interface ApnsKey {
  /** Authentication key of Apple (`.p8`, PKCS#8 PEM, P-256). */
  pem: string;
  keyId: string;
  teamId: string;
  /** Bundle identifier of the app. */
  topic: string;
  environment: 'production' | 'sandbox';
}

const HOSTS = {
  production: 'https://api.push.apple.com',
  sandbox: 'https://api.sandbox.push.apple.com',
} as const;

/** Apple wants the provider token renewed no more often than every 20 minutes and no later than every 60. */
const TOKEN_LIFETIME_MS = 50 * 60 * 1000;

/**
 * Apple Push Notification service over HTTP/2 with token-based authentication (an ES256 JWT of the
 * authentication key). The payload holds the fixed text and the count, never the content of a message.
 */
export class ApnsAdapter implements PushAdapter {
  readonly platform = 'ios';
  private provider: { value: string; issuedAt: number } | null = null;

  constructor(
    private readonly key: ApnsKey,
    private readonly post: HttpPost,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private async providerToken(): Promise<string> {
    const nowMs = this.now().getTime();
    if (this.provider && nowMs - this.provider.issuedAt < TOKEN_LIFETIME_MS) return this.provider.value;
    const value = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: this.key.keyId })
      .setIssuer(this.key.teamId)
      .setIssuedAt(Math.floor(nowMs / 1000))
      .sign(await importPKCS8(this.key.pem, 'ES256'));
    this.provider = { value, issuedAt: nowMs };
    return value;
  }

  async send(deviceToken: string, notice: PushNotice): Promise<PushOutcome> {
    const text = NOTICE_TEXT[notice.locale];
    const response = await this.post(
      `${HOSTS[this.key.environment]}/3/device/${encodeURIComponent(deviceToken)}`,
      {
        authorization: `bearer ${await this.providerToken()}`,
        'apns-topic': this.key.topic,
        'apns-push-type': 'alert',
        'apns-priority': '10',
        'apns-collapse-id': 'mail',
        'content-type': 'application/json',
      },
      JSON.stringify({
        aps: { alert: { title: text.title, body: text[notice.kind] } },
        kind: notice.kind,
        count: notice.count,
      }),
    );
    if (response.status === 200) return 'sent';
    // 410: the token is no longer active for the topic; BadDeviceToken: it never was.
    if (response.status === 410 || /BadDeviceToken|Unregistered/.test(response.body)) return 'invalid-token';
    // An expired provider token (403 ExpiredProviderToken) is renewed on the next send.
    if (response.status === 403) this.provider = null;
    return 'failed';
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
