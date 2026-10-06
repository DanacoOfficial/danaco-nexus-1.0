import { type DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import {
  HealthModule,
  JwtAuthGuard,
  JwtVerifier,
  Keyring,
  RateLimitGuard,
  RateLimiter,
} from '@nexus/service-kit';
import { Redis } from 'ioredis';
import type { JSONWebKeySet } from 'jose';
import type { Logger } from 'pino';
import { AssistantController } from './assistant.controller.js';
import { ASSISTANT_CONFIG, type AssistantConfig } from './config.js';
import { ConversationsService } from './conversations/conversations.service.js';
import { createDatabase, DATABASE, SQL_CLIENT } from './database/db.js';
import { CatalogService, VALKEY } from './gateway/catalog.service.js';
import { FETCH } from './gateway/fetch.js';
import { GATEWAY_LOGGER, GatewayService } from './gateway/gateway.service.js';
import { SlotsService } from './gateway/slots.service.js';
import { AssistantExportController, InternalController } from './internal.controller.js';
import { KEYRING, ProviderKeysService } from './keys/provider-keys.service.js';
import { UsageService } from './usage/usage.service.js';

export interface AssistantModuleOptions {
  /** Test deployments verify tokens against an in-memory key set instead of Account's JWKS URL. */
  jwks?: JSONWebKeySet;
  /** Provider HTTP client; tests replay recorded provider responses through it. */
  fetch?: typeof fetch;
}

@Module({})
export class AppModule {
  static register(
    config: AssistantConfig,
    logger: Logger,
    options: AssistantModuleOptions = {},
  ): DynamicModule {
    const { db, client } = createDatabase(config.DATABASE_URL);
    const valkey = new Redis(config.VALKEY_URL, { lazyConnect: false, maxRetriesPerRequest: 3 });
    return {
      module: AppModule,
      imports: [
        HealthModule.register({
          database: async () => {
            await client`select 1`;
          },
          valkey: async () => {
            await valkey.ping();
          },
        }),
      ],
      controllers: [AssistantController, InternalController, AssistantExportController],
      providers: [
        { provide: ASSISTANT_CONFIG, useValue: config },
        { provide: DATABASE, useValue: db },
        { provide: SQL_CLIENT, useValue: client },
        { provide: VALKEY, useValue: valkey },
        { provide: FETCH, useValue: options.fetch ?? globalThis.fetch },
        { provide: GATEWAY_LOGGER, useValue: logger },
        {
          provide: KEYRING,
          useValue: Keyring.fromSpecs(config.NEXUS_KEK, config.NEXUS_KEK_PREVIOUS),
        },
        { provide: RateLimiter, useValue: new RateLimiter(valkey, 'assistant-rl') },
        ProviderKeysService,
        CatalogService,
        SlotsService,
        UsageService,
        GatewayService,
        ConversationsService,
        {
          provide: JwtVerifier,
          useValue: new JwtVerifier({
            issuer: config.ACCOUNT_ISSUER,
            audience: 'assistant',
            jwks: options.jwks ?? new URL(config.ACCOUNT_JWKS_URL),
            // Account records signed-out sessions in the shared Valkey (ADR-0015).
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
}
