import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import type { Kysely } from 'kysely';
import type Provider from 'oidc-provider';
import type { KoaContextWithOIDC } from 'oidc-provider';
import { contextOf } from '../common/request-context.js';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { DATABASE } from '../database/database.js';
import type { Database } from '../database/schema.js';
import { DevicesService } from '../account/devices.service.js';
import { SecurityLogService } from '../security-log/security-log.service.js';
import { UsersRepository } from '../users/users.repository.js';
import { ClientsService } from './clients.service.js';
import { purgeExpired } from './postgres-adapter.js';
import { createProvider } from './provider.factory.js';
import { SigningKeysService } from './signing-keys.service.js';

const MAINTENANCE_INTERVAL_MS = 60_000;

/**
 * Owns the oidc-provider instance. The provider reads its signing keys at construction, so after a key
 * rotation a new instance is built and swapped in; requests already in flight finish on the old one.
 */
@Injectable()
export class ProviderHost implements OnApplicationShutdown {
  private readonly logger = new Logger('OidcProvider');
  private provider: Provider | null = null;
  private keyVersion = '';
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    private readonly keys: SigningKeysService,
    private readonly clients: ClientsService,
    private readonly users: UsersRepository,
    private readonly devices: DevicesService,
    private readonly securityLog: SecurityLogService,
  ) {}

  get current(): Provider {
    if (!this.provider) throw new Error('OIDC provider is not started');
    return this.provider;
  }

  async start(): Promise<void> {
    await this.refresh();
    this.timer = setInterval(() => {
      void this.maintainSafely();
    }, MAINTENANCE_INTERVAL_MS);
    this.timer.unref();
  }

  /** One maintenance tick; a failure is logged by class and retried on the next tick. */
  async maintainSafely(now = new Date()): Promise<boolean> {
    try {
      await this.maintain(now);
      return true;
    } catch (error) {
      this.logger.error({ error: error instanceof Error ? error.name : typeof error }, 'maintenance failed');
      return false;
    }
  }

  async maintain(now = new Date()): Promise<void> {
    await this.refresh(now);
    await purgeExpired(this.db, now);
  }

  /** Rotates keys when due and rebuilds the provider if the published key set changed. */
  async refresh(now = new Date()): Promise<void> {
    await this.keys.rotate(now);
    const keySet = await this.keys.keySet();
    if (keySet.version === this.keyVersion && this.provider) return;
    const provider = createProvider({
      config: this.config,
      db: this.db,
      keys: keySet,
      findUser: (id) => this.users.byId(id),
      isFirstPartyClient: (clientId) => this.clients.isFirstParty(clientId),
    });
    this.subscribe(provider);
    this.provider = provider;
    this.keyVersion = keySet.version;
    this.logger.log({ keys: keySet.privateKeys.length }, 'provider (re)built');
  }

  private subscribe(provider: Provider): void {
    provider.on('authorization.success', (ctx: KoaContextWithOIDC) => {
      const session = ctx.oidc.session;
      if (!session?.accountId || !session.uid) return;
      const context = contextOf({ ip: ctx.ip, headers: ctx.headers });
      const methods = (session.authorizations ? ['session'] : []).concat(session.amr ?? []);
      void this.devices.touch(session.accountId, session.uid, context, methods).catch(() => undefined);
    });
    provider.on('grant.error', (ctx: KoaContextWithOIDC, error: Error) => {
      if ((error as { error_detail?: unknown }).error_detail !== 'refresh token already used') return;
      const accountId = ctx.oidc.entities.RefreshToken?.accountId ?? null;
      void this.securityLog
        .record('refresh_token_reuse', accountId, contextOf({ ip: ctx.ip, headers: ctx.headers }), {
          clientId: ctx.oidc.client?.clientId,
        })
        .catch(() => undefined);
    });
    provider.on('server_error', (_ctx: KoaContextWithOIDC, error: Error) => {
      this.logger.error({ error: error.message }, 'provider server error');
    });
  }

  /** Express middleware mounted under `/oidc`; delegates to whichever provider instance is current. */
  middleware(): (request: Request, response: Response, next: NextFunction) => void {
    return (request, response, next) => {
      const handler = this.current.callback() as (request: Request, response: Response) => Promise<void>;
      handler(request, response).catch(next);
    };
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
