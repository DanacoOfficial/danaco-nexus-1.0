// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/app.module.ts
// Responsibility:   Implements app.module.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { HealthModule, JwtAuthGuard, JwtVerifier, Keyring, RateLimiter } from '@nexus/service-kit';
import { Redis } from 'ioredis';
import { createLocalJWKSet, type JWTHeaderParameters } from 'jose';
import type { Logger } from 'pino';
import { AccountsService } from './accounts/accounts.service.js';
import { AuditService } from './audit/audit.service.js';
import { Clock } from './common/clock.js';
import { RateLimitGuard } from './common/rate-limit.guard.js';
import { ACCOUNT_CONFIG, type AccountConfig } from './config.js';
import { createDatabase, DATABASE, SQL_CLIENT } from './database/db.js';
import { HomeIdentityService } from './home/home-identity.service.js';
import { HomeLinks } from './home/home-links.js';
import { HomeClient } from './home/home.client.js';
import { JwksController } from './keys/jwks.controller.js';
import { KEYRING, SigningKeysService } from './keys/signing-keys.service.js';
import { OAuthController } from './oauth/oauth.controller.js';
import { BackchannelLogoutService } from './oauth/backchannel-logout.service.js';
import { OAuthService } from './oauth/oauth.service.js';
import { SyncDataController } from './sync/sync-data.controller.js';
import { FamilyController } from './family/family.controller.js';
import { SyncService } from './sync/sync.service.js';
import { TokensService, VALKEY } from './tokens/tokens.service.js';

export { LOGGER } from './app.tokens.js';
import { LOGGER } from './app.tokens.js';

/** Providers shared by the Account API and the Sync entry point. */
export function coreProviders(config: AccountConfig, logger: Logger, clock: Clock = new Clock()) {
  const { db, client } = createDatabase(config.DATABASE_URL);
  const valkey = new Redis(config.VALKEY_URL, { lazyConnect: false, maxRetriesPerRequest: 3 });
  const keyring = Keyring.fromSpecs(config.DANACO_NEXUS_1_KEK, config.DANACO_NEXUS_1_KEK_PREVIOUS);
  return {
    db,
    client,
    valkey,
    providers: [
      { provide: ACCOUNT_CONFIG, useValue: config },
      { provide: LOGGER, useValue: logger },
      { provide: DATABASE, useValue: db },
      { provide: SQL_CLIENT, useValue: client },
      { provide: VALKEY, useValue: valkey },
      { provide: KEYRING, useValue: keyring },
      { provide: Clock, useValue: clock },
      { provide: RateLimiter, useValue: new RateLimiter(valkey) },
      AuditService,
      SigningKeysService,
      TokensService,
      {
        provide: JwtVerifier,
        inject: [SigningKeysService],
        useFactory: (keys: SigningKeysService) =>
          new JwtVerifier({
            issuer: config.PUBLIC_ORIGIN,
            audience: 'account',
            jwks: async (header: JWTHeaderParameters) =>
              createLocalJWKSet({ keys: await keys.verificationKeys() })(header),
            revocations: valkey,
          }),
      },
      {
        provide: APP_GUARD,
        inject: [JwtVerifier, Reflector],
        useFactory: (verifier: JwtVerifier, reflector: Reflector) =>
          new JwtAuthGuard(verifier, reflector),
      },
      { provide: APP_GUARD, useClass: RateLimitGuard },
    ],
  };
}

@Module({})
export class AppModule {
  static register(config: AccountConfig, logger: Logger, clock?: Clock): DynamicModule {
    const core = coreProviders(config, logger, clock);
    return {
      module: AppModule,
      imports: [
        HealthModule.register({
          database: async () => {
            await core.client`select 1`;
          },
          valkey: async () => {
            await core.valkey.ping();
          },
        }),
      ],
      controllers: [JwksController, OAuthController, SyncDataController, FamilyController],
      providers: [
        ...core.providers,
        AccountsService,
        OAuthService,
        BackchannelLogoutService,
        HomeClient,
        HomeLinks,
        HomeIdentityService,
        SyncService,
      ],
    };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
