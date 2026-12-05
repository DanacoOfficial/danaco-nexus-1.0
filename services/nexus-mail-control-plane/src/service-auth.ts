// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/service-auth.ts
// Responsibility:   Implements service-auth.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from './config.js';
import { MAIL_SCOPE } from './home.js';
import { DomainProblem } from './problem.js';
import { RATE_RULES, RequestLimiter } from './rate-limit/request-limiter.js';
import { ACCESS_TOKEN_VERIFIER, type AccessTokenVerifier } from './tokens.js';

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/** Compares digests so neither the token length nor its content leaks through timing. */
export function matchesAnyToken(presented: string, tokens: readonly string[]): boolean {
  const candidate = digest(presented);
  let matched = false;
  for (const token of tokens) matched = timingSafeEqual(candidate, digest(token)) || matched;
  return matched;
}

export interface ServiceRequest {
  headers: Record<string, string | undefined>;
  /** Client address (behind the gateway: the address it saw, `TRUSTED_PROXY_HOPS`). */
  ip?: string;
  /** Actor recorded in the audit log: the end user or administrator on whose behalf a service calls. */
  actor?: string;
}

const ACTOR = /^[A-Za-z0-9@._:+-]{1,200}$/;
const JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

/**
 * The control plane is reachable only by Nexus Mail services with a static service token (admin API,
 * jobs, operators). Services pass the acting person in `x-nexus-actor` for the audit log.
 */
@Injectable()
export class ServiceTokenGuard implements CanActivate {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ServiceRequest>();
    const header = request.headers['authorization'] ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const caller = token && matchesAnyToken(token, this.config.SERVICE_TOKENS) ? 'service' : null;
    if (caller === null) {
      throw new DomainProblem(401, 'unauthorized', 'Service token missing or invalid');
    }
    const actor = request.headers['x-nexus-actor'] ?? caller;
    if (!ACTOR.test(actor)) {
      throw new DomainProblem(400, 'invalid-actor', 'The x-nexus-actor header is malformed');
    }
    request.actor = actor;
    return true;
  }
}

/**
 * The webmail's own token for booking pages (`BOOKING_SERVICE_TOKENS`, ADR-0076): separate from the service
 * tokens, so a compromised webmail cannot reach the administration routes. Without any configured it opens nothing.
 */
@Injectable()
export class BookingServiceGuard implements CanActivate {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly limiter: RequestLimiter,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ServiceRequest & { params?: Record<string, string> }>();
    const header = request.headers['authorization'] ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token || !matchesAnyToken(token, this.config.BOOKING_SERVICE_TOKENS))
      throw new DomainProblem(401, 'unauthorized', 'Service token missing or invalid');
    // One person's page cannot use up the token's allowance for others, and each request asks Home.
    this.limiter.take(RATE_RULES.bookingToken, request.params?.['subject'] ?? 'unknown');
    return true;
  }
}

/**
 * The token of Nexus Home for the account routes `/v1/service/accounts/{sub}/…` (`HOME_SERVICE_TOKENS`,
 * ADR-0100): separate from the service tokens of the administration, so a leak at one side opens nothing of the
 * other. Without any configured it opens nothing. The actor in the audit log is `home`.
 */
@Injectable()
export class HomeServiceGuard implements CanActivate {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly limiter: RequestLimiter,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ServiceRequest>();
    const header = request.headers['authorization'] ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token || !matchesAnyToken(token, this.config.HOME_SERVICE_TOKENS)) {
      // Wrong tokens are counted per client address, so guessing is slowed down.
      const address = request.ip ?? 'unknown';
      this.limiter.assertOpen(RATE_RULES.badToken, address);
      this.limiter.record(RATE_RULES.badToken, address);
      throw new DomainProblem(401, 'unauthorized', 'Service token missing or invalid');
    }
    this.limiter.take(RATE_RULES.homeService, 'home');
    request.actor = 'home';
    return true;
  }
}

/**
 * The shared secret of Nexus Home for its account events (`HOME_EVENT_SECRETS`, header `X-Nexus-Sekret`,
 * ADR-0102). Without any configured it opens nothing. The actor in the audit log is `home`.
 */
@Injectable()
export class HomeEventGuard implements CanActivate {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly limiter: RequestLimiter,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ServiceRequest>();
    const secret = request.headers['x-nexus-sekret'] ?? '';
    if (!secret || !matchesAnyToken(secret, this.config.HOME_EVENT_SECRETS)) {
      const address = request.ip ?? 'unknown';
      this.limiter.assertOpen(RATE_RULES.badToken, address);
      this.limiter.record(RATE_RULES.badToken, address);
      throw new DomainProblem(401, 'unauthorized', 'Event secret missing or invalid');
    }
    this.limiter.take(RATE_RULES.homeService, 'home-events');
    request.actor = 'home';
    return true;
  }
}

/** Subject of the verified user token (set by `UserTokenGuard`). */
export const Subject = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const subject = context.switchToHttp().getRequest<UserRequest>().subject;
  if (!subject) throw new DomainProblem(401, 'unauthorized', 'Access token missing or invalid');
  return subject;
});

export interface UserRequest extends ServiceRequest {
  /** Nexus Home `sub` of the signed-in person; the owner of every mailbox the request touches. */
  subject?: string;
  homeToken?: string;
  /** Home session (`sid`) of the token, when it states one. */
  sessionId?: string;
}

/** The Home session identifier of the verified user token, or null when the token carries none. */
export const SessionId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string | null =>
    context.switchToHttp().getRequest<UserRequest>().sessionId ?? null,
);

/** The person's Nexus Home access token (set by `UserTokenGuard`), for questions to Home. */
export const HomeToken = createParamDecorator((_data: unknown, context: ExecutionContext): string =>
  String(context.switchToHttp().getRequest<UserRequest>().homeToken),
);

/**
 * Self-service routes (ADR-0022, ADR-0031): a Nexus Home access token of a Nexus Mail client with the
 * `nexus.mail` scope. The owner is always the token's subject, never a request parameter.
 */
@Injectable()
export class UserTokenGuard implements CanActivate {
  constructor(
    @Inject(ACCESS_TOKEN_VERIFIER) private readonly verifyAccessToken: AccessTokenVerifier,
    private readonly limiter: RequestLimiter,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<UserRequest>();
    const header = request.headers['authorization'] ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const caller = JWT.test(token) ? await this.verifyAccessToken(token) : null;
    if (!caller?.scopes.includes(MAIL_SCOPE)) {
      // Tokens that fail verification are counted per address, so guessing or replaying them is slowed down. A valid
      // token is never refused for the failures of others: the web applications call from one internal address.
      const address = request.ip ?? 'unknown';
      this.limiter.assertOpen(RATE_RULES.badToken, address);
      this.limiter.record(RATE_RULES.badToken, address);
      throw new DomainProblem(401, 'unauthorized', 'Access token missing or invalid');
    }
    // The web applications call from their own addresses, so the person is counted, not the caller.
    this.limiter.take(RATE_RULES.person, caller.subject);
    request.subject = caller.subject;
    request.actor = caller.subject;
    request.homeToken = token;
    if (caller.sessionId) request.sessionId = caller.sessionId;
    return true;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
