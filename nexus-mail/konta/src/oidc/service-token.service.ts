import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { importJWK, SignJWT, type JWK } from 'jose';
import { APP_CONFIG, type AppConfig, issuerUrl } from '../config/config.js';
import { SigningKeysService, SIGNING_ALGORITHM } from './signing-keys.service.js';

export const SERVICE_CLIENT_ID = 'nexus-accounts';

/**
 * Access tokens for calls made by this service itself (for example, telling the control plane that an
 * account was deleted). The service is the issuer, so it signs them with its current key directly — the
 * same result as a client-credentials grant against its own token endpoint, without the round trip.
 */
@Injectable()
export class ServiceTokenService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly keys: SigningKeysService,
  ) {}

  async issue(audience: string, scope: string, ttlSeconds = 120): Promise<string> {
    const [current] = (await this.keys.keySet()).privateKeys as (JWK & { kid: string })[];
    if (!current) throw new Error('No signing key');
    const key = await importJWK(current, SIGNING_ALGORITHM);
    return new SignJWT({ scope, client_id: SERVICE_CLIENT_ID })
      .setProtectedHeader({ alg: SIGNING_ALGORITHM, kid: current.kid, typ: 'at+jwt' })
      .setIssuer(issuerUrl(this.config))
      .setSubject(SERVICE_CLIENT_ID)
      .setAudience(audience)
      .setJti(randomUUID())
      .setIssuedAt()
      .setExpirationTime(`${ttlSeconds}s`)
      .sign(key);
  }
}
