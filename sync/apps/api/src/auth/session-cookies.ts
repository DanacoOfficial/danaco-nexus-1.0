// Augments FastifyRequest/FastifyReply with cookie support.
import type {} from '@fastify/cookie';
import { Inject, Injectable } from '@nestjs/common';
import { constantTimeEqual, ForbiddenError, UnauthorizedError } from '@nexus/service-kit';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { createHmac } from 'node:crypto';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { SESSION_ABSOLUTE_MS } from '../tokens/tokens.service.js';

export const REFRESH_COOKIE = '__Host-nx_rt';
export const CSRF_COOKIE = '__Host-nx_csrf';
export const CSRF_HEADER = 'x-csrf-token';

/**
 * Portal session cookies. The refresh token is HttpOnly; the CSRF token is readable by the portal
 * (same origin) and must be echoed in X-CSRF-Token. It is an HMAC of the refresh token, so it
 * changes with every rotation and cannot be forged without the server secret (double submit).
 */
@Injectable()
export class SessionCookies {
  private readonly secret: Buffer;

  constructor(@Inject(ACCOUNT_CONFIG) config: AccountConfig) {
    this.secret = Buffer.from(config.CSRF_SECRET, 'base64');
  }

  csrfFor(refreshToken: string): string {
    return createHmac('sha256', this.secret).update(refreshToken).digest('base64url');
  }

  set(reply: FastifyReply, refreshToken: string): string {
    const csrf = this.csrfFor(refreshToken);
    const common = {
      path: '/',
      secure: true,
      sameSite: 'strict' as const,
      maxAge: SESSION_ABSOLUTE_MS / 1000,
    };
    void reply.setCookie(REFRESH_COOKIE, refreshToken, { ...common, httpOnly: true });
    void reply.setCookie(CSRF_COOKIE, csrf, { ...common, httpOnly: false });
    return csrf;
  }

  clear(reply: FastifyReply): void {
    void reply.clearCookie(REFRESH_COOKIE, {
      path: '/',
      secure: true,
      sameSite: 'strict',
      httpOnly: true,
    });
    void reply.clearCookie(CSRF_COOKIE, { path: '/', secure: true, sameSite: 'strict' });
  }

  /** Returns the refresh token after checking the CSRF header against it. */
  requireWithCsrf(request: FastifyRequest): string {
    const refreshToken = request.cookies[REFRESH_COOKIE];
    if (!refreshToken) throw new UnauthorizedError('no_session', 'Not signed in');
    const header = request.headers[CSRF_HEADER];
    if (
      typeof header !== 'string' ||
      !constantTimeEqual(Buffer.from(header), Buffer.from(this.csrfFor(refreshToken)))
    ) {
      throw new ForbiddenError('csrf_failed', 'Missing or invalid CSRF token');
    }
    return refreshToken;
  }

  /** Refresh token of the portal session, if any (no CSRF: used by top-level GET navigations). */
  peek(request: FastifyRequest): string | undefined {
    return request.cookies[REFRESH_COOKIE];
  }
}
