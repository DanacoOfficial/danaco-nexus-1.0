import { type CanActivate, type ExecutionContext, Inject, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { createLocalJWKSet, jwtVerify, type JWK, type JWTPayload } from 'jose';
import { Errors } from '../common/errors.js';
import { APP_CONFIG, type AppConfig, issuerUrl } from '../config/config.js';
import { SigningKeysService } from './signing-keys.service.js';

export const ACCOUNTS_AUDIENCE = 'nexus-accounts';
const REQUIRED_SCOPES = Symbol('REQUIRED_SCOPES');

/** Declares the scopes (any of) a handler requires from the bearer token. */
export const RequireScopes = (...scopes: string[]) => SetMetadata(REQUIRED_SCOPES, scopes);

export interface Principal {
  /** Subject: a user id, or the client id for client-credentials tokens. */
  subject: string;
  clientId: string;
  scopes: Set<string>;
  sessionUid: string | null;
  isUser: boolean;
}

declare module 'express' {
  interface Request {
    principal?: Principal;
  }
}

/**
 * Verifies JWT access tokens issued by this provider for the accounts API (audience `nexus-accounts`)
 * against the local key set, without a network round trip.
 */
@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly keys: SigningKeysService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(execution: ExecutionContext): Promise<boolean> {
    const request = execution.switchToHttp().getRequest<Request>();
    const header = request.headers.authorization ?? '';
    const token = /^Bearer\s+(\S+)$/i.exec(header)?.[1];
    if (!token) throw Errors.unauthorized();
    const keySet = await this.keys.keySet();
    const publicKeys = keySet.privateKeys.map((key): JWK => {
      const publicKey: JWK & { d?: string } = { ...key };
      delete publicKey.d;
      return publicKey;
    });
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, createLocalJWKSet({ keys: publicKeys }), {
        issuer: issuerUrl(this.config),
        audience: ACCOUNTS_AUDIENCE,
        algorithms: ['ES256'],
        typ: 'at+jwt',
      }));
    } catch {
      throw Errors.unauthorized();
    }
    const scopes = new Set(typeof payload['scope'] === 'string' ? payload['scope'].split(' ') : []);
    const required =
      this.reflector.getAllAndOverride<string[] | undefined>(REQUIRED_SCOPES, [
        execution.getHandler(),
        execution.getClass(),
      ]) ?? [];
    if (required.length > 0 && !required.some((scope) => scopes.has(scope))) throw Errors.forbidden();
    const clientId = typeof payload['client_id'] === 'string' ? payload['client_id'] : '';
    const subject = typeof payload.sub === 'string' ? payload.sub : clientId;
    request.principal = {
      subject,
      clientId,
      scopes,
      sessionUid: typeof payload['sid'] === 'string' ? payload['sid'] : null,
      isUser: subject !== clientId,
    };
    return true;
  }
}
