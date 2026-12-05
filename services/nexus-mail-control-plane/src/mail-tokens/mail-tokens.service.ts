// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mail-tokens/mail-tokens.service.ts
// Responsibility:   Implements mail-tokens.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import {
  calculateJwkThumbprint,
  createLocalJWKSet,
  type CryptoKey,
  exportJWK,
  importPKCS8,
  type JWK,
  jwtVerify,
  SignJWT,
} from 'jose';
import { randomUUID } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { RevocationsService } from '../auth/revocations.service.js';
import { ControlPlaneStore, type MailboxRow } from '../database/store.js';
import { DomainProblem } from '../problem.js';
import { CLOCK, type Clock, HOME_ACCOUNTS, type HomeAccounts } from '../tokens.js';

interface SigningKeys {
  active: { kid: string; key: CryptoKey };
  published: JWK[];
}

export interface MailToken {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  address: string;
}

async function publicJwk(pem: string): Promise<{ kid: string; key: CryptoKey; jwk: JWK }> {
  const key = await importPKCS8(pem, 'ES256', { extractable: true });
  const { crv, x, y } = await exportJWK(key);
  const jwk: JWK = { kty: 'EC', crv: String(crv), x: String(x), y: String(y) };
  const kid = await calculateJwkThumbprint(jwk);
  return { kid, key, jwk: { ...jwk, kid, alg: 'ES256', use: 'sig' } };
}

/**
 * Tokens for the mail server (ADR-0031). Stalwart's OIDC directory reads the mailbox address from the
 * `email` claim, which Nexus Home does not know: a person's Home token is exchanged here for a short
 * token naming their sign-in mailbox, signed with a key whose set this service publishes.
 */
@Injectable()
export class MailTokensService {
  private keys: Promise<SigningKeys> | null = null;

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(HOME_ACCOUNTS) private readonly home: HomeAccounts,
    private readonly store: ControlPlaneStore,
    private readonly revocations: RevocationsService,
  ) {}

  private signingKeys(): Promise<SigningKeys> {
    this.keys ??= (async () => {
      const active = await publicJwk(this.config.MAIL_TOKEN_SIGNING_KEY);
      const previous = this.config.MAIL_TOKEN_PREVIOUS_KEY
        ? await publicJwk(this.config.MAIL_TOKEN_PREVIOUS_KEY)
        : null;
      return {
        active: { kid: active.kid, key: active.key },
        published: previous ? [active.jwk, previous.jwk] : [active.jwk],
      };
    })();
    return this.keys;
  }

  async keySet(): Promise<{ keys: JWK[] }> {
    return { keys: (await this.signingKeys()).published };
  }

  discovery(): Record<string, unknown> {
    const issuer = this.config.MAIL_TOKEN_ISSUER;
    // People sign in at Nexus Home; these two addresses only complete the metadata document.
    const home = this.config.HOME_ISSUER.replace(/\/+$/, '');
    return {
      issuer,
      jwks_uri: `${issuer}/jwks`,
      userinfo_endpoint: `${issuer}/userinfo`,
      authorization_endpoint: `${home}/oauth/authorize`,
      token_endpoint: `${home}/oauth/token`,
      response_types_supported: ['code'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['ES256'],
      scopes_supported: [this.config.MAIL_TOKEN_SCOPE],
      claims_supported: ['sub', 'email', 'name'],
    };
  }

  /** The mailbox a person signs in to mail with: the chosen one, else the first of their own. */
  async signInMailbox(subject: string): Promise<MailboxRow | null> {
    const owned = (await this.store.mailboxesOf(subject)).filter((row) => row.kind === 'user');
    const chosen = await this.store.primaryMailboxId(subject);
    return owned.find((row) => row.id === chosen) ?? owned[0] ?? null;
  }

  async issue(subject: string, homeToken: string, sessionId: string | null = null): Promise<MailToken> {
    // The session ended at Home (back-channel logout with `sid`) while the client still held its token.
    if (sessionId !== null && (await this.revocations.isSessionRevoked(sessionId)))
      throw new DomainProblem(401, 'unauthorized', 'The Nexus account session has ended');
    const account = await this.home.byToken(homeToken);
    if (!account || account.subject !== subject)
      throw new DomainProblem(401, 'unauthorized', 'The Nexus account session has ended');
    if (!account.access)
      throw new DomainProblem(403, 'no-access', 'The Nexus account has no access to Nexus Mail');
    return this.sign(subject, account.name, sessionId);
  }

  /**
   * A token for the booking pages of a person who consented to it (ADR-0076): the service holds no Home token
   * of theirs, so Home is asked about the account itself. An account Home does not know any more loses the
   * consent; a locked one gets no token while it is locked.
   */
  async issueForBooking(subject: string): Promise<MailToken> {
    if (!(await this.store.hasBookingGrant(subject)))
      throw new DomainProblem(404, 'booking-grant-not-found', 'The person has not allowed booking pages');
    const account = await this.home.bySubject(subject);
    if (!account.access) {
      if (account.reason === 'konto_nieznane') await this.store.deleteBookingGrant(subject);
      throw new DomainProblem(403, 'no-access', 'The Nexus account has no access to Nexus Mail');
    }
    return this.sign(subject, account.name, null);
  }

  private async sign(subject: string, name: string | null, sessionId: string | null): Promise<MailToken> {
    const mailbox = await this.signInMailbox(subject);
    if (!mailbox)
      throw new DomainProblem(409, 'no-mailbox', 'The account has no mailbox yet', 'Create a mailbox first');
    const { active } = await this.signingKeys();
    const now = Math.floor(this.clock().getTime() / 1000);
    const token = await new SignJWT({
      email: mailbox.address,
      name: name ?? mailbox.address,
      scope: this.config.MAIL_TOKEN_SCOPE,
      ...(sessionId === null ? {} : { sid: sessionId }),
    })
      .setProtectedHeader({ alg: 'ES256', kid: active.kid, typ: 'at+jwt' })
      .setIssuer(this.config.MAIL_TOKEN_ISSUER)
      .setSubject(subject)
      .setAudience(this.config.MAIL_TOKEN_AUDIENCE)
      .setJti(randomUUID())
      .setIssuedAt(now)
      .setExpirationTime(now + this.config.MAIL_TOKEN_TTL_SECONDS)
      .sign(active.key);
    return {
      access_token: token,
      token_type: 'Bearer',
      expires_in: this.config.MAIL_TOKEN_TTL_SECONDS,
      address: mailbox.address,
    };
  }

  /** Claims of a mail-server token this service signed, for directory lookups; null when invalid. */
  async userinfo(token: string): Promise<{ sub: string; email: string; name: string } | null> {
    try {
      const { payload } = await jwtVerify(token, createLocalJWKSet(await this.keySet()), {
        issuer: this.config.MAIL_TOKEN_ISSUER,
        audience: this.config.MAIL_TOKEN_AUDIENCE,
        algorithms: ['ES256'],
        currentDate: this.clock(),
      });
      if (typeof payload.sub !== 'string' || typeof payload['email'] !== 'string') return null;
      // The account signed out at Home after this token was issued (back-channel logout).
      if (
        payload.iat !== undefined &&
        (await this.revocations.isRevoked(payload.sub, new Date(payload.iat * 1000)))
      ) {
        return null;
      }
      // The one Home session this token was issued for ended (back-channel logout with `sid`).
      if (typeof payload['sid'] === 'string' && (await this.revocations.isSessionRevoked(payload['sid']))) {
        return null;
      }
      const name = typeof payload['name'] === 'string' ? payload['name'] : payload['email'];
      return { sub: payload.sub, email: payload['email'], name };
    } catch {
      return null;
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
