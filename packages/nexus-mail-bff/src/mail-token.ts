// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-bff/src/mail-token.ts
// Responsibility:   Implements mail-token.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { z } from 'zod';
import { SessionExpiredError } from './session.js';

/** The account has no mailbox yet; the person creates one in Account Center first. */
export class NoMailboxError extends Error {
  constructor() {
    super('The account has no mailbox yet');
    this.name = 'NoMailboxError';
  }
}

export interface MailGrant {
  token: string;
  expiresAt: number;
  address: string;
}

export type MailTokenExchange = (homeToken: string) => Promise<MailGrant>;

const GrantSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().int().positive(),
  address: z.string().min(3),
});

/**
 * `POST /v1/me/mail-token` of the control plane (ADR-0031). An ended Home session or an account without
 * access to Nexus Mail (401, 403) ends the BFF session; 409 means the account has no mailbox.
 */
export function controlPlaneMailTokens(
  controlPlaneUrl: string,
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
  now: () => number = Date.now,
): MailTokenExchange {
  return async (homeToken) => {
    const response = await fetchImpl(`${controlPlaneUrl.replace(/\/+$/, '')}/v1/me/mail-token`, {
      method: 'POST',
      headers: { authorization: `Bearer ${homeToken}`, accept: 'application/json' },
    });
    if (response.status === 401 || response.status === 403) throw new SessionExpiredError();
    if (response.status === 409) throw new NoMailboxError();
    if (!response.ok) throw new Error(`The control plane answered HTTP ${response.status}`);
    const grant = GrantSchema.parse(await response.json());
    return { token: grant.access_token, expiresAt: now() + grant.expires_in * 1000, address: grant.address };
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
