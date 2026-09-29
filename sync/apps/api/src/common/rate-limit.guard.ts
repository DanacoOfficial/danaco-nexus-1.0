import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RateLimitedError, RateLimiter } from '@nexus/service-kit';
import type { FastifyReply, FastifyRequest } from 'fastify';

export interface RateLimitRule {
  /** Bucket name, e.g. "login". The client IP (and the principal, when known) is appended. */
  name: string;
  limit: number;
  windowSeconds: number;
}

const RATE_LIMIT_KEY = 'nexus:rate-limit';
export const RateLimit = (rule: RateLimitRule) => SetMetadata(RATE_LIMIT_KEY, rule);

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
