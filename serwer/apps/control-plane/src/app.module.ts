import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { type DnsQuery, serverQuery } from '@nexus-mail/dns-zone';
import { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import pg from 'pg';
import { AuditController } from './audit.controller.js';
import { APP_CONFIG, type AppConfig } from './config.js';
import { SQL_POOL, type SqlPool } from './database/database.js';
import { ControlPlaneStore } from './database/store.js';
import { DomainsController, MyDomainsController } from './domains/domains.controller.js';
import { DomainsService } from './domains/domains.service.js';
import { HealthController } from './health.controller.js';
import { homeAccounts, homeTokenVerifier } from './home.js';
import { AccountSyncService } from './mailboxes/account-sync.service.js';
import { MailTokenIssuerController, MyMailTokenController } from './mail-tokens/mail-tokens.controller.js';
import { MailTokensService } from './mail-tokens/mail-tokens.service.js';
import { MailboxesController, MyMailboxesController } from './mailboxes/mailboxes.controller.js';
import { MailboxesService } from './mailboxes/mailboxes.service.js';
import { MailingListsController, MyListsController } from './mailing-lists/mailing-lists.controller.js';
import { MailingListsService } from './mailing-lists/mailing-lists.service.js';
import { ProblemDetailsFilter } from './problem.js';
import {
  ACCESS_TOKEN_VERIFIER,
  type AccessTokenVerifier,
  CLOCK,
  type Clock,
  DNS_QUERY,
  HOME_ACCOUNTS,
  type HomeAccounts,
  STALWART,
} from './tokens.js';
import { TraceController } from './trace/trace.controller.js';
import { OrganizationsController } from './organizations.controller.js';
import { QuarantineService } from './quarantine.service.js';
import { RetentionService } from './retention.service.js';
import { SharedMailboxesService } from './shared-mailboxes.service.js';
import { TraceService } from './trace/trace.service.js';

/** Collaborators that talk to the outside world; tests pass doubles for them. */
export interface ControlPlaneDependencies {
  pool: SqlPool;
  stalwart: StalwartAdminClient;
  dns: DnsQuery;
  clock: Clock;
  verifyAccessToken: AccessTokenVerifier;
  home: HomeAccounts;
}

export function productionDependencies(config: AppConfig): ControlPlaneDependencies {
  return {
    pool: new pg.Pool({ connectionString: config.DATABASE_URL, max: 10 }),
    stalwart: new StalwartAdminClient({
      baseUrl: config.STALWART_URL,
      auth: { type: 'bearer', token: config.STALWART_API_KEY },
    }),
    dns: serverQuery(config.DNS_RESOLVER),
    clock: () => new Date(),
    verifyAccessToken: homeTokenVerifier(config),
    home: homeAccounts(config),
  };
}

@Module({})
export class AppModule {
  static register(config: AppConfig, dependencies: ControlPlaneDependencies): DynamicModule {
    return {
      module: AppModule,
      controllers: [
        HealthController,
        AuditController,
        MailTokenIssuerController,
        MyMailTokenController,
        MyMailboxesController,
        MyListsController,
        MyDomainsController,
        DomainsController,
        MailboxesController,
        MailingListsController,
        TraceController,
        OrganizationsController,
      ],
      providers: [
        { provide: APP_CONFIG, useValue: config },
        { provide: SQL_POOL, useValue: dependencies.pool },
        { provide: STALWART, useValue: dependencies.stalwart },
        { provide: DNS_QUERY, useValue: dependencies.dns },
        { provide: CLOCK, useValue: dependencies.clock },
        { provide: ACCESS_TOKEN_VERIFIER, useValue: dependencies.verifyAccessToken },
        { provide: HOME_ACCOUNTS, useValue: dependencies.home },
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
        ControlPlaneStore,
        DomainsService,
        MailboxesService,
        AccountSyncService,
        MailTokensService,
        MailingListsService,
        TraceService,
        RetentionService,
        QuarantineService,
        SharedMailboxesService,
      ],
    };
  }
}
