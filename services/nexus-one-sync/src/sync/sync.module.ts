// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/sync/sync.module.ts
// Responsibility:   Implements sync.module.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import {
  createLogger,
  createService,
  HealthModule,
  JwtAuthGuard,
  JwtVerifier,
} from '@nexus/service-kit';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createLocalJWKSet, type JWTHeaderParameters } from 'jose';
import type { Logger } from 'pino';
import { coreProviders } from '../app.module.js';
import { AccountErasureService } from '../accounts/account-erasure.service.js';
import { Clock } from '../common/clock.js';
import type { AccountConfig } from '../config.js';
import { HomeLinks } from '../home/home-links.js';
import { HomeClient } from '../home/home.client.js';
import { SigningKeysService } from '../keys/signing-keys.service.js';
import { HomeAwareJwtVerifier } from './home-token.verifier.js';
import { InternalController } from './internal.controller.js';
import { SYNC_BODY_LIMIT, SyncController } from './sync.controller.js';
import { SyncService } from './sync.service.js';

/**
 * Sync runs as its own process and Deployment (ADR-0012): it shares the database, keys and code
 * with the Account API but scales with sync traffic and accepts only tokens issued for `aud=sync`
 * and, when Nexus Home is configured, Home's tokens for Sync.
 */
@Module({})
export class SyncModule {
  static register(config: AccountConfig, logger: Logger, clock?: Clock): DynamicModule {
    const core = coreProviders(config, logger, clock);
    const shared = core.providers.filter(
      (provider) =>
        !(
          typeof provider === 'object' &&
          'provide' in provider &&
          (provider.provide === JwtVerifier || provider.provide === APP_GUARD)
        ),
    );
    return {
      module: SyncModule,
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
      controllers: [SyncController, InternalController],
      providers: [
        ...shared,
        SyncService,
        AccountErasureService,
        HomeClient,
        HomeLinks,
        {
          provide: JwtVerifier,
          inject: [SigningKeysService, HomeClient, HomeLinks],
          useFactory: (keys: SigningKeysService, home: HomeClient, links: HomeLinks) =>
            new HomeAwareJwtVerifier(
              {
                issuer: config.PUBLIC_ORIGIN,
                audience: 'sync',
                jwks: async (header: JWTHeaderParameters) =>
                  createLocalJWKSet({ keys: await keys.verificationKeys() })(header),
                revocations: core.valkey,
              },
              home,
              links,
              core.valkey,
            ),
        },
        {
          provide: APP_GUARD,
          inject: [JwtVerifier, Reflector],
          useFactory: (verifier: JwtVerifier, reflector: Reflector) =>
            new JwtAuthGuard(verifier, reflector),
        },
      ],
    };
  }
}

export async function createSyncApp(
  config: AccountConfig,
  logger: Logger = createLogger('sync', config.DANACO_NEXUS_1_REGION, config.LOG_LEVEL),
  clock?: Clock,
): Promise<NestFastifyApplication> {
  const app = await createService(SyncModule.register(config, logger, clock), {
    logger,
    corsOrigins: [],
    bodyLimit: SYNC_BODY_LIMIT,
  });
  // Chromium sends protobuf with this content type; the controller decodes the raw bytes.
  app
    .getHttpAdapter()
    .getInstance()
    .addContentTypeParser(
      ['application/octet-stream', 'application/x-protobuf'],
      { parseAs: 'buffer' },
      (_request, body, done) => done(null, body),
    );
  return app;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
