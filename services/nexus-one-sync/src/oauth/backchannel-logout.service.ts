// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/oauth/backchannel-logout.service.ts
// Responsibility:   Implements backchannel-logout.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import { AuditService } from '../audit/audit.service.js';
import type { RequestMeta } from '../common/request-meta.js';
import { DATABASE, type Database } from '../database/db.js';
import { sessions } from '../database/schema.js';
import {
  HOME_LOGOUT_JTI_PREFIX,
  HOME_LOGOUT_JTI_TTL_SECONDS,
  HOME_LOGOUT_SID_PREFIX,
  HOME_LOGOUT_SUB_PREFIX,
  HOME_LOGOUT_TTL_SECONDS,
} from '../home/home-logout.js';
import { HomeLinks } from '../home/home-links.js';
import { HomeClient } from '../home/home.client.js';
import { TokensService, VALKEY } from '../tokens/tokens.service.js';
import { OAuthError } from './oauth.service.js';

const BACKCHANNEL_EVENT = 'http://schemas.openid.net/event/backchannel-logout';

/**
 * Receiver of the back-channel logout of Nexus Home (accounts contract, `przyjmijWylogowanieZaplecza`).
 * The token is checked as the contract requires: signature with the JWKS of Home, `iss`, `aud`, the
 * `events` claim, no `nonce`, and one use per `jti`. A `sid` ends the access tokens of that Home
 * session (Sync refuses them at once); a `sub` alone signs the account out everywhere: its sessions
 * here end and every access token issued up to the logout is refused.
 */
@Injectable()
export class BackchannelLogoutService {
  constructor(
    private readonly home: HomeClient,
    private readonly links: HomeLinks,
    private readonly tokens: TokensService,
    private readonly audit: AuditService,
    @Inject(DATABASE) private readonly db: Database,
    @Inject(VALKEY) private readonly valkey: Redis,
  ) {}

  async receive(logoutToken: string, meta?: RequestMeta): Promise<void> {
    if (!this.home.configured)
      throw new OAuthError('invalid_request', 'Back-channel logout is not configured');
    let payload;
    try {
      payload = await this.home.verifyLogoutToken(logoutToken);
    } catch {
      throw new OAuthError('invalid_request', 'The logout token is not valid');
    }
    const events = payload.events;
    if (typeof events !== 'object' || events === null || !(BACKCHANNEL_EVENT in events))
      throw new OAuthError('invalid_request', 'The logout token has no back-channel logout event');
    if ('nonce' in payload)
      throw new OAuthError('invalid_request', 'A logout token must not carry a nonce');
    const sub = typeof payload.sub === 'string' ? payload.sub : undefined;
    const sid = typeof payload.sid === 'string' ? payload.sid : undefined;
    if (!sub && !sid) throw new OAuthError('invalid_request', 'The logout token names no session');
    const jti = String(payload.jti);
    const iat = typeof payload.iat === 'number' ? payload.iat : Math.floor(Date.now() / 1000);

    const first = await this.valkey.set(
      `${HOME_LOGOUT_JTI_PREFIX}${jti}`,
      '1',
      'EX',
      HOME_LOGOUT_JTI_TTL_SECONDS,
      'NX',
    );
    if (first === null)
      throw new OAuthError('invalid_request', 'The logout token was already used');
    try {
      await this.apply({ sub, sid, iat }, meta);
    } catch (error) {
      // Home retries only when it gets no 400, so a failed attempt must not burn the token.
      await this.valkey.del(`${HOME_LOGOUT_JTI_PREFIX}${jti}`);
      throw error;
    }
  }

  private async apply(
    logout: { sub: string | undefined; sid: string | undefined; iat: number },
    meta?: RequestMeta,
  ): Promise<void> {
    if (logout.sid) {
      await this.valkey.set(
        `${HOME_LOGOUT_SID_PREFIX}${logout.sid}`,
        '1',
        'EX',
        HOME_LOGOUT_TTL_SECONDS,
      );
    }
    const accountId = logout.sub ? await this.links.accountOf(logout.sub) : undefined;
    if (logout.sub && !logout.sid) {
      await this.valkey.set(
        `${HOME_LOGOUT_SUB_PREFIX}${logout.sub.toLowerCase()}`,
        String(logout.iat),
        'EX',
        HOME_LOGOUT_TTL_SECONDS,
      );
      if (accountId) {
        const open = await this.db
          .select({ id: sessions.id })
          .from(sessions)
          .where(and(eq(sessions.accountId, accountId), isNull(sessions.revokedAt)));
        for (const session of open) await this.tokens.revokeSession(session.id);
      }
    }
    await this.audit.record('home_backchannel_logout', accountId ?? null, meta, {
      scope: logout.sid ? 'session' : 'account',
    });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
