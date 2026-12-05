// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/src/auth.ts
// Responsibility:   Implements auth.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import type { Redis } from 'ioredis';
import {
  createLocalJWKSet,
  createRemoteJWKSet,
  errors as joseErrors,
  jwtVerify,
  type JSONWebKeySet,
  type JWTVerifyGetKey,
} from 'jose';
import { ForbiddenError, UnauthorizedError } from './errors.js';
import type { PlanLimits } from './plans.js';

export interface Principal {
  accountId: string;
  sessionId: string;
  scopes: string[];
  amr: string[];
  /** Plan code of Nexus Home (`free`, `standard`, `premium`, `professional`, `ultra`, `bez_limitu`). */
  plan: string;
  /** Limits of the plan as Home reports them; absent when the token carries no Home answer. */
  limits?: PlanLimits;
  /** Present for service-to-service tokens (client credentials). */
  service?: string;
}

export interface JwtVerifierOptions {
  issuer: string;
  audience: string;
  /** JWKS URL of Nexus Account, an in-memory key set, or a key resolver (Account itself). */
  jwks: URL | JSONWebKeySet | JWTVerifyGetKey;
  /** Valkey client used to reject tokens of revoked sessions before they expire. */
  revocations?: Redis;
}

export const REVOKED_SESSION_PREFIX = 'revoked_session:';

/** Verifies EdDSA access tokens issued by Nexus Account (ADR-0015). */
export class JwtVerifier {
  private readonly keys: JWTVerifyGetKey;

  constructor(private readonly options: JwtVerifierOptions) {
    const { jwks } = options;
    if (typeof jwks === 'function') this.keys = jwks;
    else if (jwks instanceof URL) this.keys = createRemoteJWKSet(jwks, { cacheMaxAge: 300_000 });
    else this.keys = createLocalJWKSet(jwks);
  }

  async verify(token: string): Promise<Principal> {
    let payload;
    try {
      ({ payload } = await jwtVerify(token, this.keys, {
        issuer: this.options.issuer,
        audience: this.options.audience,
        algorithms: ['EdDSA'],
        clockTolerance: 5,
      }));
    } catch (error) {
      const expired = error instanceof joseErrors.JWTExpired;
      throw new UnauthorizedError(
        expired ? 'token_expired' : 'invalid_token',
        expired ? 'Access token expired' : 'Access token is not valid',
      );
    }
    const sessionId = String(payload.sid ?? '');
    if (
      sessionId &&
      this.options.revocations &&
      (await this.options.revocations.exists(`${REVOKED_SESSION_PREFIX}${sessionId}`))
    ) {
      throw new UnauthorizedError('session_revoked', 'Session was signed out');
    }
    return {
      accountId: String(payload.sub),
      sessionId,
      scopes: typeof payload.scope === 'string' ? payload.scope.split(' ').filter(Boolean) : [],
      amr: Array.isArray(payload.amr) ? payload.amr.map(String) : [],
      plan: typeof payload.plan === 'string' ? payload.plan : 'free',
      ...(typeof payload.svc === 'string' ? { service: payload.svc } : {}),
    };
  }
}

export function bearerToken(request: Pick<FastifyRequest, 'headers'>): string | undefined {
  const header = request.headers.authorization;
  if (!header) return undefined;
  const [scheme, value] = header.split(' ');
  return scheme?.toLowerCase() === 'bearer' && value ? value : undefined;
}

const PUBLIC_KEY = 'nexus:public';
const SCOPES_KEY = 'nexus:scopes';

/** Marks a route as not requiring authentication. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);
/** Requires every listed scope in the access token. */
export const RequireScopes = (...scopes: string[]) => SetMetadata(SCOPES_KEY, scopes);

type AuthenticatedRequest = FastifyRequest & { principal?: Principal };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly verifier: JwtVerifier,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, targets)) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = bearerToken(request);
    if (!token) throw new UnauthorizedError('unauthenticated', 'Missing bearer token');
    const principal = await this.verifier.verify(token);
    const required = this.reflector.getAllAndOverride<string[]>(SCOPES_KEY, targets) ?? [];
    const missing = required.filter((scope) => !principal.scopes.includes(scope));
    if (missing.length > 0)
      throw new ForbiddenError('insufficient_scope', `Missing scope: ${missing.join(' ')}`);
    request.principal = principal;
    return true;
  }
}

export const CurrentPrincipal = createParamDecorator(
  (_: unknown, context: ExecutionContext): Principal => {
    const principal = context.switchToHttp().getRequest<AuthenticatedRequest>().principal;
    if (!principal) throw new UnauthorizedError();
    return principal;
  },
);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
