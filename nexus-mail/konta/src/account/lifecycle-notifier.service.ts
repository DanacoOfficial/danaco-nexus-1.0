import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { ServiceTokenService } from '../oidc/service-token.service.js';

/** Notifies the mail control plane about account lifecycle changes that affect mailboxes. */
@Injectable()
export class LifecycleNotifier {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly tokens: ServiceTokenService,
    @Inject('FETCH') private readonly fetchImpl: typeof fetch,
  ) {}

  /**
   * Asks the control plane to delete every mailbox owned by the account. Resolves only when the control
   * plane confirms, so the account row is kept (and retried later) while mailboxes still exist.
   */
  async accountDeleted(userId: string): Promise<void> {
    const token = await this.tokens.issue('nexus-mail-control', 'mail:admin');
    const response = await this.fetchImpl(
      `${this.config.CONTROL_PLANE_URL.replace(/\/+$/, '')}/internal/accounts/${encodeURIComponent(userId)}`,
      {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(30_000),
      },
    );
    if (!response.ok && response.status !== 404)
      throw new Error(`Control plane refused account deletion: HTTP ${response.status}`);
  }
}
