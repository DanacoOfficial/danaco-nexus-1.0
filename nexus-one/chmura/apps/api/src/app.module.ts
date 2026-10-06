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
import { BackupsController } from './backups/backups.controller.js';
import { CLOUD_CONFIG, type CloudConfig } from './config.js';
import { AccountKeysService, KEYRING } from './crypto/account-keys.service.js';
import { createDatabase, DATABASE, SQL_CLIENT } from './database/db.js';
import { ContentService } from './files/content.service.js';
import { FileLinksService } from './files/file-links.service.js';
import { FilesController, PublicFilesController } from './files/files.controller.js';
import { NodesService } from './files/nodes.service.js';
import {
  CloudExportController,
  InternalController,
  PublicAvatarsController,
} from './internal/internal.controller.js';
import {
  clamavScanner,
  SCAN_LOGGER,
  SCANNER,
  ScanService,
  type Scanner,
} from './scan/scan.service.js';
import { PublicSharesController, SharesController } from './shares/shares.controller.js';
import { SharesService } from './shares/shares.service.js';
import { createS3Client, ObjectStore, S3_CLIENT } from './storage/object-store.js';
import { UploadsController } from './uploads/uploads.controller.js';
import { UPLOADS_LOGGER, UploadsService } from './uploads/uploads.service.js';
import { UsageService } from './usage/usage.service.js';

export interface CloudModuleOptions {
  /** Test deployments verify tokens against an in-memory key set instead of Account's JWKS URL. */
  jwks?: JSONWebKeySet;
  scanner?: Scanner;
}

@Module({})
export class AppModule {
  static register(
    config: CloudConfig,
    logger: Logger,
    options: CloudModuleOptions = {},
  ): DynamicModule {
    const { db, client } = createDatabase(config.DATABASE_URL);
    const valkey = new Redis(config.VALKEY_URL, { lazyConnect: false, maxRetriesPerRequest: 3 });
    const s3 = createS3Client(config);
    const store = new ObjectStore(s3, config);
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
          objectStorage: () => store.ping(),
        }),
      ],
      controllers: [
        FilesController,
        PublicFilesController,
        UploadsController,
        SharesController,
        PublicSharesController,
        BackupsController,
        InternalController,
        PublicAvatarsController,
        CloudExportController,
      ],
      providers: [
        { provide: CLOUD_CONFIG, useValue: config },
        { provide: DATABASE, useValue: db },
        { provide: SQL_CLIENT, useValue: client },
        { provide: S3_CLIENT, useValue: s3 },
        {
          provide: KEYRING,
          useValue: Keyring.fromSpecs(config.NEXUS_KEK, config.NEXUS_KEK_PREVIOUS),
        },
        { provide: RateLimiter, useValue: new RateLimiter(valkey, 'cloud-rl') },
        { provide: SCANNER, useValue: options.scanner ?? clamavScanner(config) },
        { provide: SCAN_LOGGER, useValue: logger },
        { provide: UPLOADS_LOGGER, useValue: logger },
        { provide: ObjectStore, useValue: store },
        AccountKeysService,
        UsageService,
        NodesService,
        ContentService,
        FileLinksService,
        ScanService,
        UploadsService,
        SharesService,
        {
          provide: JwtVerifier,
          useValue: new JwtVerifier({
            issuer: config.ACCOUNT_ISSUER,
            audience: 'cloud',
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
