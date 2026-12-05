// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/app.module.ts
// Responsibility:   Implements app.module.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { PublicRoutesGuard } from './rate-limit/public-routes.guard.js';
import { RequestLimiter } from './rate-limit/request-limiter.js';
import { type DnsQuery, serverQuery } from '@nexus-mail/dns-zone';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import pg from 'pg';
import { AuditController } from './audit.controller.js';
import { BookingTokenController, MyBookingGrantController } from './booking/booking-grants.controller.js';
import { DesktopReleasesController } from './desktop-releases/desktop-releases.controller.js';
import { DesktopReleasesService } from './desktop-releases/desktop-releases.service.js';
import { MyProxyController } from './proxy/proxy.controller.js';
import { ProxyService } from './proxy/proxy.service.js';
import { MyOpenPgpKeysController, WebKeyDirectoryController } from './wkd/wkd.controller.js';
import { WkdService } from './wkd/wkd.service.js';
import {
  ExternalAccountsMaintenanceController,
  MyExternalAccountsController,
} from './external-accounts/external-accounts.controller.js';
import { ExternalAccountsService } from './external-accounts/external-accounts.service.js';
import { ExternalAccountsStore } from './external-accounts/external-accounts.store.js';
import { EXTERNAL_MAIL, type ExternalMailRuntime, externalMailRuntime } from './external-accounts/runtime.js';
import { BackchannelController } from './auth/backchannel.controller.js';
import { RevocationsService } from './auth/revocations.service.js';
import { APP_CONFIG, type AppConfig } from './config.js';
import { SQL_POOL, type SqlPool } from './database/database.js';
import { ControlPlaneStore } from './database/store.js';
import { DiscoveryController } from './discovery/discovery.controller.js';
import { DiscoveryService } from './discovery/discovery.service.js';
import { DomainsController, MyDomainsController } from './domains/domains.controller.js';
import { DomainsService } from './domains/domains.service.js';
import { HealthController } from './health.controller.js';
import { homeAccounts, homeLogoutVerifier, homeTokenVerifier } from './home.js';
import { AccountPurgeService } from './mailboxes/account-purge.service.js';
import { AccountSyncService } from './mailboxes/account-sync.service.js';
import {
  AccountEventsController,
  ServiceAccountsController,
  ServiceAddressesController,
} from './service-accounts/service-accounts.controller.js';
import { SnoozeService } from './mailboxes/snooze.service.js';
import { MailTokenIssuerController, MyMailTokenController } from './mail-tokens/mail-tokens.controller.js';
import { MailTokensService } from './mail-tokens/mail-tokens.service.js';
import { MailboxExportService } from './mailboxes/export.service.js';
import { MailboxesController, MyMailboxesController } from './mailboxes/mailboxes.controller.js';
import { MailboxesService } from './mailboxes/mailboxes.service.js';
import { MailingListsController, MyListsController } from './mailing-lists/mailing-lists.controller.js';
import { MailingListsService } from './mailing-lists/mailing-lists.service.js';
import { tlsCertificateProbe } from './monitoring/certificate-probe.js';
import { MonitoringController } from './monitoring/monitoring.controller.js';
import { MonitoringService } from './monitoring/monitoring.service.js';
import { ProblemDetailsFilter } from './problem.js';
import { PUSH_RUNTIME, type PushRuntime } from './push/adapter.js';
import {
  MyPushDevicesController,
  PushMaintenanceController,
  PushReceiveController,
} from './push/push.controller.js';
import { PushService } from './push/push.service.js';
import { PushStore } from './push/push.store.js';
import { pushRuntime } from './push/runtime.js';
import { QueueController } from './queue/queue.controller.js';
import { QueueService } from './queue/queue.service.js';
import { ReportsController } from './reports/reports.controller.js';
import { ReportsService } from './reports/reports.service.js';
import { ReportsStore } from './reports/reports.store.js';
import {
  ACCESS_TOKEN_VERIFIER,
  type AccessTokenVerifier,
  CERTIFICATE_PROBE,
  type CertificateProbe,
  CLOCK,
  type Clock,
  DNS_QUERY,
  HOME_ACCOUNTS,
  type HomeAccounts,
  LOGOUT_TOKEN_VERIFIER,
  type LogoutTokenVerifier,
  STALWART,
} from './tokens.js';
import { TraceController } from './trace/trace.controller.js';
import { OrganizationsController } from './organizations.controller.js';
import { QuarantineService } from './quarantine.service.js';
import { RetentionService } from './retention.service.js';
import { SharedMailboxesService } from './shared-mailboxes.service.js';
import { stalwartClient } from './stalwart-key.js';
import { TraceService } from './trace/trace.service.js';

/** Collaborators that talk to the outside world; tests pass doubles for them. */
export interface ControlPlaneDependencies {
  pool: SqlPool;
  stalwart: StalwartAdminClient;
  dns: DnsQuery;
  clock: Clock;
  verifyAccessToken: AccessTokenVerifier;
  verifyLogoutToken: LogoutTokenVerifier;
  probeCertificate: CertificateProbe;
  home: HomeAccounts;
  externalMail: ExternalMailRuntime;
  push: PushRuntime;
}

export function productionDependencies(config: AppConfig): ControlPlaneDependencies {
  return {
    pool: new pg.Pool({ connectionString: config.DATABASE_URL, max: 10 }),
    stalwart: stalwartClient(config),
    dns: serverQuery(config.DNS_RESOLVER),
    clock: () => new Date(),
    verifyAccessToken: homeTokenVerifier(config),
    verifyLogoutToken: homeLogoutVerifier(config),
    probeCertificate: tlsCertificateProbe,
    home: homeAccounts(config),
    externalMail: externalMailRuntime(config),
    push: pushRuntime(config),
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
        BackchannelController,
        DiscoveryController,
        MyMailboxesController,
        MyListsController,
        MyDomainsController,
        DomainsController,
        MailboxesController,
        MailingListsController,
        TraceController,
        QueueController,
        ReportsController,
        MonitoringController,
        OrganizationsController,
        MyExternalAccountsController,
        MyBookingGrantController,
        BookingTokenController,
        ServiceAccountsController,
        ServiceAddressesController,
        AccountEventsController,
        MyProxyController,
        MyOpenPgpKeysController,
        WebKeyDirectoryController,
        DesktopReleasesController,
        ExternalAccountsMaintenanceController,
        MyPushDevicesController,
        PushMaintenanceController,
        PushReceiveController,
      ],
      providers: [
        { provide: APP_CONFIG, useValue: config },
        { provide: SQL_POOL, useValue: dependencies.pool },
        { provide: STALWART, useValue: dependencies.stalwart },
        { provide: DNS_QUERY, useValue: dependencies.dns },
        { provide: CLOCK, useValue: dependencies.clock },
        { provide: ACCESS_TOKEN_VERIFIER, useValue: dependencies.verifyAccessToken },
        { provide: LOGOUT_TOKEN_VERIFIER, useValue: dependencies.verifyLogoutToken },
        { provide: CERTIFICATE_PROBE, useValue: dependencies.probeCertificate },
        { provide: HOME_ACCOUNTS, useValue: dependencies.home },
        { provide: EXTERNAL_MAIL, useValue: dependencies.externalMail },
        { provide: PUSH_RUNTIME, useValue: dependencies.push },
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
        { provide: APP_GUARD, useClass: PublicRoutesGuard },
        RequestLimiter,
        ControlPlaneStore,
        ReportsStore,
        DomainsService,
        DiscoveryService,
        MailboxesService,
        MailboxExportService,
        AccountPurgeService,
        AccountSyncService,
        SnoozeService,
        RevocationsService,
        MailTokensService,
        MailingListsService,
        TraceService,
        QueueService,
        ReportsService,
        MonitoringService,
        RetentionService,
        QuarantineService,
        SharedMailboxesService,
        ExternalAccountsStore,
        ExternalAccountsService,
        PushStore,
        PushService,
        { provide: ProxyService, useFactory: () => new ProxyService() },
        WkdService,
        DesktopReleasesService,
      ],
    };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
