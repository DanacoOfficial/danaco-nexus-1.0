// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/src/rate-limit-guard.ts
// Responsibility:   Implements rate-limit-guard.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { RateLimitedError } from './errors.js';
import { RateLimiter } from './rate-limit.js';

export interface RateLimitRule {
  /** Bucket name, for example "login". The client IP is appended. */
  name: string;
  limit: number;
  windowSeconds: number;
}

const RATE_LIMIT_KEY = 'nexus:rate-limit';
export const RateLimit = (rule: RateLimitRule) => SetMetadata(RATE_LIMIT_KEY, rule);

/** Applies @RateLimit rules per client IP and reports them in RateLimit headers (IETF draft). */
@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly limiter: RateLimiter,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.get<RateLimitRule | undefined>(
      RATE_LIMIT_KEY,
      context.getHandler(),
    );
    if (!rule) return true;
    const http = context.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const reply = http.getResponse<FastifyReply>();
    const result = await this.limiter.consume(
      `${rule.name}:${request.ip}`,
      rule.limit,
      rule.windowSeconds,
    );
    void reply.header('RateLimit-Policy', `${rule.limit};w=${rule.windowSeconds}`);
    void reply.header(
      'RateLimit',
      `limit=${rule.limit}, remaining=${result.remaining}, reset=${result.resetSeconds}`,
    );
    if (!result.allowed) throw new RateLimitedError(result.resetSeconds);
    return true;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
