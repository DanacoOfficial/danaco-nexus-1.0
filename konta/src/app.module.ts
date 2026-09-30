import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Redis } from 'ioredis';
import type { Kysely } from 'kysely';
import { DevicesService } from './account/devices.service.js';
import { EmailChangeService } from './account/email-change.service.js';
import { LifecycleNotifier } from './account/lifecycle-notifier.service.js';
import { PasswordService } from './account/password.service.js';
import { PrivacyService } from './account/privacy.service.js';
import { AdminController } from './api/admin.controller.js';
import { MeController } from './api/me.controller.js';
import { PublicController } from './api/public.controller.js';
import { AuthenticationService } from './authentication/authentication.service.js';
import { CaptchaService } from './captcha/captcha.service.js';
import { ProblemDetailsFilter } from './common/problem-details.filter.js';
import { APP_CONFIG, type AppConfig } from './config/config.js';
import { secretBoxProvider } from './crypto/secret-box.provider.js';
import { createDatabase, DATABASE } from './database/database.js';
import type { Database } from './database/schema.js';
import { HealthController } from './health/health.controller.js';
import { HealthService } from './health/health.service.js';
import { InteractionController } from './interaction/interaction.controller.js';
import { createMailTransport, MAIL_TRANSPORT, MailerService } from './mail/mailer.service.js';
import { BackupCodesService } from './mfa/backup-codes.service.js';
import { TotpService } from './mfa/totp.service.js';
import { WebauthnService } from './mfa/webauthn.service.js';
import { AccessTokenGuard } from './oidc/access-token.guard.js';
import { ClientsService } from './oidc/clients.service.js';
import { ProviderHost } from './oidc/provider-host.service.js';
import { ServiceTokenService } from './oidc/service-token.service.js';
import { SessionRevocationService } from './oidc/session-revocation.service.js';
import { SigningKeysService } from './oidc/signing-keys.service.js';
import { RateLimitService, VALKEY } from './rate-limit/rate-limit.service.js';
import { RegistrationService } from './registration/registration.service.js';
import { SecurityLogService } from './security-log/security-log.service.js';
import { UsersRepository } from './users/users.repository.js';
import { VerificationTokensService } from './verification/verification-tokens.service.js';

export interface AppOverrides {
  database?: Kysely<Database>;
  valkey?: Redis;
  mailTransport?: { sendMail: (message: Record<string, unknown>) => Promise<unknown> };
  fetch?: typeof fetch;
}

/** Wires the service; tests replace the outbound mail transport and HTTP client through overrides. */
@Module({})
export class AppModule {
  static register(config: AppConfig, overrides: AppOverrides = {}): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, PublicController, MeController, AdminController, InteractionController],
      providers: [
        { provide: APP_CONFIG, useValue: config },
        {
          provide: DATABASE,
          useFactory: () =>
            overrides.database ?? createDatabase(config.DATABASE_URL, config.DATABASE_POOL_MAX),
        },
        {
          provide: VALKEY,
          useFactory: () =>
            overrides.valkey ?? new Redis(config.VALKEY_URL, { maxRetriesPerRequest: 3, lazyConnect: false }),
        },
        { provide: MAIL_TRANSPORT, useFactory: () => overrides.mailTransport ?? createMailTransport(config) },
        { provide: 'FETCH', useValue: overrides.fetch ?? fetch },
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
        secretBoxProvider,
        HealthService,
        UsersRepository,
        SecurityLogService,
        RateLimitService,
        CaptchaService,
        MailerService,
        VerificationTokensService,
        RegistrationService,
        AuthenticationService,
        TotpService,
        BackupCodesService,
        WebauthnService,
        SessionRevocationService,
        DevicesService,
        PasswordService,
        EmailChangeService,
        PrivacyService,
        LifecycleNotifier,
        SigningKeysService,
        ClientsService,
        ServiceTokenService,
        ProviderHost,
        AccessTokenGuard,
      ],
    };
  }
}
