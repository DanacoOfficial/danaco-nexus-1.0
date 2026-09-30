import { Inject, Injectable } from '@nestjs/common';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { SigningKeysService } from '../keys/signing-keys.service.js';

export type ServiceAudience = 'cloud' | 'assistant';

/**
 * Calls other Nexus services on behalf of an account. The bearer token is a short-lived JWT signed
 * with Account's own key (claim svc=account); receivers verify it through the same JWKS as user
 * tokens, so no shared secret exists between services.
 */
@Injectable()
export class ServiceClient {
  constructor(
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    private readonly keys: SigningKeysService,
  ) {}

  private baseUrl(audience: ServiceAudience): string {
    return audience === 'cloud'
      ? this.config.CLOUD_INTERNAL_URL
      : this.config.ASSISTANT_INTERNAL_URL;
  }

  async request(
    audience: ServiceAudience,
    method: string,
    path: string,
    accountId: string,
    body?: { contentType: string; data: Buffer | string },
  ): Promise<Response> {
    const token = await this.keys.sign(
      { sub: accountId, svc: 'account', scope: 'internal' },
      this.config.PUBLIC_ORIGIN,
      audience,
      60,
    );
    return fetch(new URL(path, this.baseUrl(audience)), {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body ? { 'content-type': body.contentType } : {}),
      },
      ...(body ? { body: body.data } : {}),
      signal: AbortSignal.timeout(10_000),
    });
  }
}
