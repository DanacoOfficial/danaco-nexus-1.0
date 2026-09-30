import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { RegistrationResponseJSON } from '@simplewebauthn/server';
import type { Request } from 'express';
import { z } from 'zod';
import { DevicesService, type DeviceSummary } from '../account/devices.service.js';
import { EmailChangeSchema, EmailChangeService } from '../account/email-change.service.js';
import { ChangePasswordSchema, PasswordService } from '../account/password.service.js';
import { DeletionRequestSchema, PrivacyService } from '../account/privacy.service.js';
import { AuthenticationService } from '../authentication/authentication.service.js';
import { Errors } from '../common/errors.js';
import { Context, type RequestContext } from '../common/request-context.js';
import { ZodBody, ZodPipe, ZodResponse } from '../common/zod-api.js';
import type { User } from '../database/schema.js';
import { BackupCodesService } from '../mfa/backup-codes.service.js';
import { TotpService } from '../mfa/totp.service.js';
import { type PasskeySummary, WebauthnService } from '../mfa/webauthn.service.js';
import { AccessTokenGuard, type Principal, RequireScopes } from '../oidc/access-token.guard.js';
import { type SecurityEvent, SecurityLogService } from '../security-log/security-log.service.js';
import { UsersRepository } from '../users/users.repository.js';

export const ProfileUpdateSchema = z
  .object({
    displayName: z.string().trim().min(1).max(100),
    locale: z.enum(['pl-PL', 'en-US']),
    timeZone: z
      .string()
      .refine((zone) => Intl.supportedValuesOf('timeZone').includes(zone), 'unknown IANA time zone'),
  })
  .partial();

const TotpCodeSchema = z.object({ code: z.string().regex(/^\d{6}$/) });
const TotpDisableSchema = z.object({ code: z.string().max(64) });
const PasskeyRegistrationSchema = z.object({
  name: z.string().max(64).default('Passkey'),
  response: z.record(z.string(), z.unknown()),
});
const PasskeyRenameSchema = z.object({ name: z.string().min(1).max(64) });
const LimitSchema = z.object({ limit: z.coerce.number().int().min(1).max(500).default(50) });

export const ProfileSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  emailVerified: z.boolean(),
  displayName: z.string(),
  locale: z.string(),
  timeZone: z.string(),
  roles: z.array(z.string()),
  organizationId: z.uuid().nullable(),
  status: z.string(),
  deletionScheduledFor: z.string().nullable(),
});
export type Profile = z.infer<typeof ProfileSchema>;

export function toProfile(user: User): Profile {
  return {
    id: user.id,
    email: user.email,
    emailVerified: user.email_verified_at !== null,
    displayName: user.display_name,
    locale: user.locale,
    timeZone: user.time_zone,
    roles: user.roles,
    organizationId: user.organization_id,
    status: user.status,
    deletionScheduledFor: user.deletion_scheduled_for?.toISOString() ?? null,
  };
}

function principal(request: Request): Principal {
  const value = request.principal;
  if (!value?.isUser) throw Errors.forbidden();
  return value;
}

/** Self-service API of the signed-in user (Account Center, webmail settings). */
@ApiTags('me')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@RequireScopes('account')
@Controller('v1/me')
export class MeController {
  constructor(
    private readonly users: UsersRepository,
    private readonly authentication: AuthenticationService,
    private readonly passwords: PasswordService,
    private readonly emailChange: EmailChangeService,
    private readonly devices: DevicesService,
    private readonly privacy: PrivacyService,
    private readonly totp: TotpService,
    private readonly backupCodes: BackupCodesService,
    private readonly webauthn: WebauthnService,
    private readonly securityLog: SecurityLogService,
  ) {}

  private async user(request: Request): Promise<User> {
    const user = await this.users.byId(principal(request).subject);
    if (!user) throw Errors.unauthorized();
    return user;
  }

  @Get()
  @ZodResponse(200, 'Profile of the signed-in user.', ProfileSchema)
  async profile(@Req() request: Request): Promise<Profile> {
    return toProfile(await this.user(request));
  }

  @Patch()
  @ZodBody(ProfileUpdateSchema)
  @ZodResponse(200, 'Updated profile.', ProfileSchema)
  async update(
    @Req() request: Request,
    @Body(new ZodPipe(ProfileUpdateSchema)) body: z.output<typeof ProfileUpdateSchema>,
  ): Promise<Profile> {
    const user = await this.user(request);
    const updated = await this.users.update(user.id, {
      ...(body.displayName !== undefined ? { display_name: body.displayName } : {}),
      ...(body.locale !== undefined ? { locale: body.locale } : {}),
      ...(body.timeZone !== undefined ? { time_zone: body.timeZone } : {}),
    });
    return toProfile(updated);
  }

  @Get('security-events')
  async events(
    @Req() request: Request,
    @Query(new ZodPipe(LimitSchema)) query: z.output<typeof LimitSchema>,
  ): Promise<SecurityEvent[]> {
    return this.securityLog.forUser((await this.user(request)).id, query.limit);
  }

  @Get('devices')
  async listDevices(@Req() request: Request): Promise<DeviceSummary[]> {
    return this.devices.list((await this.user(request)).id, principal(request).sessionUid);
  }

  @Delete('devices/:id')
  @HttpCode(204)
  async revokeDevice(
    @Req() request: Request,
    @Param('id') id: string,
    @Context() context: RequestContext,
  ): Promise<void> {
    await this.devices.revoke((await this.user(request)).id, id, context);
  }

  @Post('password')
  @HttpCode(204)
  @ZodBody(ChangePasswordSchema)
  async changePassword(
    @Req() request: Request,
    @Body(new ZodPipe(ChangePasswordSchema)) body: z.output<typeof ChangePasswordSchema>,
    @Context() context: RequestContext,
  ): Promise<void> {
    await this.passwords.change((await this.user(request)).id, body, context, principal(request).sessionUid);
  }

  @Post('email')
  @HttpCode(202)
  @ZodBody(EmailChangeSchema)
  async changeEmail(
    @Req() request: Request,
    @Body(new ZodPipe(EmailChangeSchema)) body: z.output<typeof EmailChangeSchema>,
    @Context() context: RequestContext,
  ): Promise<{ status: 'accepted' }> {
    await this.emailChange.request((await this.user(request)).id, body, context);
    return { status: 'accepted' };
  }

  @Get('mfa')
  async mfaState(
    @Req() request: Request,
  ): Promise<{ totp: boolean; passkeys: number; backupCodesRemaining: number; required: boolean }> {
    const user = await this.user(request);
    const state = await this.authentication.secondFactorState(user);
    return {
      totp: state.methods.includes('totp'),
      passkeys: await this.webauthn.count(user.id),
      backupCodesRemaining: await this.backupCodes.remaining(user.id),
      required: state.required,
    };
  }

  @Post('mfa/totp')
  async beginTotp(@Req() request: Request): Promise<{ secret: string; otpauthUri: string }> {
    const user = await this.user(request);
    return this.totp.begin(user.id, user.email);
  }

  /** Confirms the authenticator and returns fresh backup codes (shown once). */
  @Post('mfa/totp/confirm')
  @ZodBody(TotpCodeSchema)
  async confirmTotp(
    @Req() request: Request,
    @Body(new ZodPipe(TotpCodeSchema)) body: z.output<typeof TotpCodeSchema>,
    @Context() context: RequestContext,
  ): Promise<{ backupCodes: string[] }> {
    const user = await this.user(request);
    await this.totp.confirm(user.id, body.code);
    await this.securityLog.record('mfa_enabled', user.id, context, { method: 'totp' });
    return { backupCodes: await this.backupCodes.regenerate(user.id) };
  }

  @Post('mfa/totp/disable')
  @HttpCode(204)
  @ZodBody(TotpDisableSchema)
  async disableTotp(
    @Req() request: Request,
    @Body(new ZodPipe(TotpDisableSchema)) body: z.output<typeof TotpDisableSchema>,
    @Context() context: RequestContext,
  ): Promise<void> {
    const user = await this.user(request);
    const method = /^\d{6}$/.test(body.code) ? 'totp' : 'backup_code';
    await this.authentication.verifySecondFactor(user, method, body.code, context);
    await this.totp.disable(user.id);
    if ((await this.webauthn.count(user.id)) === 0) await this.backupCodes.clear(user.id);
    await this.securityLog.record('mfa_disabled', user.id, context, { method: 'totp' });
  }

  @Post('mfa/backup-codes')
  async regenerateBackupCodes(
    @Req() request: Request,
    @Context() context: RequestContext,
  ): Promise<{ backupCodes: string[] }> {
    const user = await this.user(request);
    const state = await this.authentication.secondFactorState(user);
    if (!state.methods.includes('totp') && !state.methods.includes('passkey')) {
      throw Errors.conflict(
        'no_second_factor',
        'Enable an authenticator or a passkey before creating backup codes.',
      );
    }
    const codes = await this.backupCodes.regenerate(user.id);
    await this.securityLog.record('backup_codes_regenerated', user.id, context);
    return { backupCodes: codes };
  }

  @Get('passkeys')
  async passkeys(@Req() request: Request): Promise<PasskeySummary[]> {
    return this.webauthn.list((await this.user(request)).id);
  }

  @Post('passkeys/options')
  async passkeyOptions(@Req() request: Request): Promise<unknown> {
    return this.webauthn.registrationOptions(await this.user(request));
  }

  @Post('passkeys')
  @ZodBody(PasskeyRegistrationSchema)
  async registerPasskey(
    @Req() request: Request,
    @Body(new ZodPipe(PasskeyRegistrationSchema)) body: z.output<typeof PasskeyRegistrationSchema>,
    @Context() context: RequestContext,
  ): Promise<PasskeySummary> {
    const user = await this.user(request);
    const passkey = await this.webauthn.register(
      user.id,
      body.response as unknown as RegistrationResponseJSON,
      body.name,
    );
    await this.securityLog.record('passkey_added', user.id, context, { name: passkey.name });
    return passkey;
  }

  @Patch('passkeys/:id')
  @HttpCode(204)
  @ZodBody(PasskeyRenameSchema)
  async renamePasskey(
    @Req() request: Request,
    @Param('id') id: string,
    @Body(new ZodPipe(PasskeyRenameSchema)) body: z.output<typeof PasskeyRenameSchema>,
  ): Promise<void> {
    await this.webauthn.rename((await this.user(request)).id, id, body.name);
  }

  @Delete('passkeys/:id')
  @HttpCode(204)
  async removePasskey(
    @Req() request: Request,
    @Param('id') id: string,
    @Context() context: RequestContext,
  ): Promise<void> {
    const user = await this.user(request);
    await this.webauthn.remove(user.id, id);
    await this.securityLog.record('passkey_removed', user.id, context);
  }

  @Get('export')
  async export(
    @Req() request: Request,
    @Context() context: RequestContext,
  ): Promise<Record<string, unknown>> {
    return this.privacy.export((await this.user(request)).id, context);
  }

  @Post('deletion')
  @HttpCode(202)
  @ZodBody(DeletionRequestSchema)
  async scheduleDeletion(
    @Req() request: Request,
    @Body(new ZodPipe(DeletionRequestSchema)) body: z.output<typeof DeletionRequestSchema>,
    @Context() context: RequestContext,
  ): Promise<{ deletionScheduledFor: string }> {
    const when = await this.privacy.scheduleDeletion((await this.user(request)).id, body, context);
    return { deletionScheduledFor: when.toISOString() };
  }
}
