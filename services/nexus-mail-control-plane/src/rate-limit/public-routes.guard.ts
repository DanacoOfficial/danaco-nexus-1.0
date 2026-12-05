// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/rate-limit/public-routes.guard.ts
// Responsibility:   Implements public-routes.guard.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { RATE_RULES, type RateRule, RequestLimiter } from './request-limiter.js';

interface PublicRequest {
  path: string;
  /** Client address; the gateway hops in front of the service are trusted by `TRUSTED_PROXY_HOPS`. */
  ip?: string;
}

interface PublicRoute {
  test: (path: string) => boolean;
  rule: RateRule;
  /** What the limit counts: the client address, or the device the mail server pushes to. */
  key: (request: PublicRequest) => string;
}

const byAddress = (request: PublicRequest): string => request.ip ?? 'unknown';

const ROUTES: readonly PublicRoute[] = [
  {
    // `userinfo` is left out: the mail server asks it for every authenticated request, from one address.
    test: (path) => path.startsWith('/mail-tokens/') && !path.endsWith('/userinfo'),
    rule: RATE_RULES.mailTokenDocuments,
    key: byAddress,
  },
  {
    test: (path) =>
      path === '/.well-known/mta-sts.txt' ||
      path === '/mail/config-v1.1.xml' ||
      path.startsWith('/autodiscover/') ||
      // Public key directory (ADR-0078) and update route of the desktop app (ADR-0079): answered without a token.
      path.startsWith('/.well-known/openpgpkey/') ||
      path.startsWith('/desktop-releases/'),
    rule: RATE_RULES.discovery,
    key: byAddress,
  },
  {
    // `/v1/push/receive/{device}.{secret}`: all calls come from the mail server, so the device is counted
    // (its id only; the secret is not kept).
    test: (path) => path.startsWith('/v1/push/receive/'),
    rule: RATE_RULES.pushReceive,
    key: (request) => request.path.split('/')[4]?.split('.')[0] || byAddress(request),
  },
];

/**
 * Limit of the routes that answer without a token: the documents of the mail-token issuer, the
 * autoconfiguration of hosted domains (per client address) and the push receiver (per device).
 */
@Injectable()
export class PublicRoutesGuard implements CanActivate {
  constructor(private readonly limiter: RequestLimiter) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<PublicRequest>();
    const route = ROUTES.find((entry) => entry.test(request.path));
    if (route) this.limiter.take(route.rule, route.key(request));
    return true;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
