import { type DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { HealthModule, JwtAuthGuard, JwtVerifier, Keyring, RateLimiter } from '@nexus/service-kit';
import { Redis } from 'ioredis';
import { createLocalJWKSet, type JWTHeaderParameters } from 'jose';
import type { Logger } from 'pino';
import { AccountsService } from './accounts/accounts.service.js';
import { AuditService } from './audit/audit.service.js';
import { AvatarController } from './avatars/avatar.controller.js';
import { AvatarService } from './avatars/avatar.service.js';
import { AuthController } from './auth/auth.controller.js';
import { BillingController } from './billing/billing.controller.js';
import { BillingService } from './billing/billing.service.js';
import { PAYMENT_PROVIDER } from './billing/payment-provider.js';
import { StripeProvider } from './billing/stripe.provider.js';
import { UnavailablePaymentProvider } from './billing/unavailable.provider.js';
import { ServiceClient } from './internal/service-client.js';
import { PrivacyController } from './privacy/privacy.controller.js';
import { PRIVACY_LOGGER, PrivacyService } from './privacy/privacy.service.js';
import { AuthService } from './auth/auth.service.js';
import { MfaChallengeStore } from './auth/mfa-challenge.store.js';
import { SessionCookies } from './auth/session-cookies.js';
import { Clock } from './common/clock.js';
import { RateLimitGuard } from './common/rate-limit.guard.js';
import { ACCOUNT_CONFIG, type AccountConfig } from './config.js';
import { createDatabase, DATABASE, SQL_CLIENT } from './database/db.js';
import { ExternalIdentityService } from './identity/external-identity.service.js';
import { IdentityController } from './identity/identity.controller.js';
import {
  DNS_RESOLVER,
  OrganizationsService,
  systemTxtResolver,
  type TxtResolver,
} from './identity/organizations.service.js';
import { HomeIdentityService } from './home/home-identity.service.js';
import { HomeLinks } from './home/home-links.js';
import { HomeClient } from './home/home.client.js';
import { JwksController } from './keys/jwks.controller.js';
import { KEYRING, SigningKeysService } from './keys/signing-keys.service.js';
import { MailService } from './mail/mail.service.js';
import { MeController } from './me/me.controller.js';
import { OAuthController } from './oauth/oauth.controller.js';
import { OAuthService } from './oauth/oauth.service.js';
import { SessionsService } from './me/sessions.service.js';
import { TotpService } from './mfa/totp.service.js';
import { PasskeysService } from './passkeys/passkeys.service.js';
import { SyncDataController } from './sync/sync-data.controller.js';
import { FamilyController } from './family/family.controller.js';
import { FamilyService } from './family/family.service.js';
import { SyncService } from './sync/sync.service.js';
import { TokensService, VALKEY } from './tokens/tokens.service.js';

export { LOGGER } from './app.tokens.js';
import { LOGGER } from './app.tokens.js';

/** Providers shared by the Account API and the Sync entry point. */
export function coreProviders(config: AccountConfig, logger: Logger, clock: Clock = new Clock()) {
  const { db, client } = createDatabase(config.DATABASE_URL);
  const valkey = new Redis(config.VALKEY_URL, { lazyConnect: false, maxRetriesPerRequest: 3 });
  const keyring = Keyring.fromSpecs(config.NEXUS_KEK, config.NEXUS_KEK_PREVIOUS);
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
  static register(
    config: AccountConfig,
    logger: Logger,
    clock?: Clock,
    txtResolver: TxtResolver = systemTxtResolver,
  ): DynamicModule {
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
      controllers: [
        AuthController,
        MeController,
        JwksController,
        OAuthController,
        IdentityController,
        BillingController,
        AvatarController,
        PrivacyController,
        SyncDataController,
        FamilyController,
      ],
      providers: [
        ...core.providers,
        MailService,
        AccountsService,
        AuthService,
        MfaChallengeStore,
        SessionCookies,
        TotpService,
        PasskeysService,
        SessionsService,
        OAuthService,
        ExternalIdentityService,
        HomeClient,
        HomeLinks,
        HomeIdentityService,
        OrganizationsService,
        { provide: DNS_RESOLVER, useValue: txtResolver },
        ServiceClient,
        AvatarService,
        BillingService,
        PrivacyService,
        SyncService,
        FamilyService,
        { provide: PRIVACY_LOGGER, useValue: logger },
        {
          provide: PAYMENT_PROVIDER,
          useValue:
            config.PAYMENT_PROVIDER === 'stripe'
              ? new StripeProvider({
                  apiKey: config.STRIPE_API_KEY!,
                  webhookSecret: config.STRIPE_WEBHOOK_SECRET!,
                  apiBase: config.STRIPE_API_BASE,
                  prices: {
                    plus: config.STRIPE_PRICE_PLUS,
                    pro: config.STRIPE_PRICE_PRO,
                    business: config.STRIPE_PRICE_BUSINESS,
                  },
                })
              : new UnavailablePaymentProvider(),
        },
      ],
    };
  }
}
