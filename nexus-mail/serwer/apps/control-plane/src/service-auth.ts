import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { MAIL_ADMIN_SCOPE, MAILBOXES_SCOPE } from './access-token.js';
import { APP_CONFIG, type AppConfig } from './config.js';
import { DomainProblem } from './problem.js';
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
  /** Actor recorded in the audit log: the end user or administrator on whose behalf a service calls. */
  actor?: string;
}

const ACTOR = /^[A-Za-z0-9@._:+-]{1,200}$/;
const JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

/**
 * The control plane is reachable only by Nexus services: either with a static service token (admin
 * API, operators) or with a short-lived access token that Nexus Accounts signed for this audience
 * with the `mail:admin` scope. Services pass the acting person in `x-nexus-actor` for the audit log.
 */
@Injectable()
export class ServiceTokenGuard implements CanActivate {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(ACCESS_TOKEN_VERIFIER) private readonly verifyAccessToken: AccessTokenVerifier,
  ) {}

  private async authenticate(token: string): Promise<string | null> {
    if (matchesAnyToken(token, this.config.SERVICE_TOKENS)) return 'service';
    if (!JWT.test(token)) return null;
    const caller = await this.verifyAccessToken(token);
    if (!caller?.scopes.includes(MAIL_ADMIN_SCOPE)) return null;
    return caller.clientId ?? caller.subject;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ServiceRequest>();
    const header = request.headers['authorization'] ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const caller = token ? await this.authenticate(token) : null;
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

/** Subject of the verified user token (set by `UserTokenGuard`). */
export const Subject = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const subject = context.switchToHttp().getRequest<UserRequest>().subject;
  if (!subject) throw new DomainProblem(401, 'unauthorized', 'Access token missing or invalid');
  return subject;
});

export interface UserRequest extends ServiceRequest {
  /** `sub` of the signed-in person; the owner of every mailbox the request touches. */
  subject?: string;
  accountCreatedAt?: Date;
}

/**
 * Creation time of the caller's Nexus account; a token without it counts as a new account, so a
 * missing claim can only make the limit stricter.
 */
export const AccountCreatedAt = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Date | null =>
    context.switchToHttp().getRequest<UserRequest>().accountCreatedAt ?? null,
);

/**
 * Self-service routes (ADR-0022): a person's access token with the `mailboxes` scope. The owner is
 * always the token's subject, never a request parameter.
 */
@Injectable()
export class UserTokenGuard implements CanActivate {
  constructor(@Inject(ACCESS_TOKEN_VERIFIER) private readonly verifyAccessToken: AccessTokenVerifier) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<UserRequest>();
    const header = request.headers['authorization'] ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const caller = JWT.test(token) ? await this.verifyAccessToken(token) : null;
    if (!caller?.subject) throw new DomainProblem(401, 'unauthorized', 'Access token missing or invalid');
    if (!caller.scopes.includes(MAILBOXES_SCOPE))
      throw new DomainProblem(403, 'insufficient-scope', 'The access token lacks the mailboxes scope');
    request.subject = caller.subject;
    request.actor = caller.subject;
    if (caller.accountCreatedAt) request.accountCreatedAt = caller.accountCreatedAt;
    return true;
  }
}
