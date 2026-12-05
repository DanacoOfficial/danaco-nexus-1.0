// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/mail-token.ts
// Responsibility:   Implements mail-token.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Mail-server tokens: the Home token exchanged at the control plane (ADR-0031), kept in memory only. */

import { JmapNetworkError } from '@nexus-mail/jmap-client';

export class NoMailboxError extends Error {
  constructor() {
    super('The account has no mailbox yet');
    this.name = 'NoMailboxError';
  }
}

/** A Nexus Home access token of the session, renewed when `force` is set; null when signed out. */
export type HomeToken = (force: boolean) => Promise<string | null>;

const MARGIN_MS = 30_000;

export class MailTokens {
  private cached: { token: string; expiresAt: number } | null = null;

  constructor(
    private readonly url: string,
    private readonly home: HomeToken,
    private readonly fetchImpl: typeof fetch = (input, init) => fetch(input, init),
    private readonly now: () => number = Date.now,
  ) {}

  /** A valid mail token; null when the person has to sign in again. `force` skips the cached one. */
  async token(force = false): Promise<string | null> {
    if (!force && this.cached && this.cached.expiresAt - MARGIN_MS > this.now()) return this.cached.token;
    this.cached = null;
    for (const renewHome of [force, true]) {
      const homeToken = await this.home(renewHome);
      if (!homeToken) return null;
      const response = await this.fetchImpl(this.url, {
        method: 'POST',
        headers: { authorization: `Bearer ${homeToken}`, accept: 'application/json' },
      }).catch((error: unknown) => {
        throw new JmapNetworkError(error);
      });
      if (response.status === 409) throw new NoMailboxError();
      if (response.status === 401) continue;
      if (!response.ok) throw new Error(`mail token refused: HTTP ${response.status}`);
      const body = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
      if (typeof body.access_token !== 'string') throw new Error('mail token response has no token');
      const lifetime = typeof body.expires_in === 'number' ? body.expires_in : 300;
      this.cached = { token: body.access_token, expiresAt: this.now() + lifetime * 1000 };
      return this.cached.token;
    }
    return null;
  }

  forget(): void {
    this.cached = null;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
