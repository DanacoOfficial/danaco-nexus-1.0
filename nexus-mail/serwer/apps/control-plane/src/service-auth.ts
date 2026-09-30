import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from './config.js';
import { DomainProblem } from './problem.js';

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
  /** Actor recorded in the audit log: the end user or administrator on whose behalf a service calls. */
  actor?: string;
}

const ACTOR = /^[A-Za-z0-9@._:+-]{1,200}$/;

/**
 * The control plane is reachable only by Nexus services (accounts, admin API) holding a service
 * token; they pass the acting person in `x-nexus-actor` for the audit log.
 */
@Injectable()
export class ServiceTokenGuard implements CanActivate {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ServiceRequest>();
    const header = request.headers['authorization'] ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token || !matchesAnyToken(token, this.config.SERVICE_TOKENS)) {
      throw new DomainProblem(401, 'unauthorized', 'Service token missing or invalid');
    }
    const actor = request.headers['x-nexus-actor'] ?? 'service';
    if (!ACTOR.test(actor)) {
      throw new DomainProblem(400, 'invalid-actor', 'The x-nexus-actor header is malformed');
    }
    request.actor = actor;
    return true;
  }
}
