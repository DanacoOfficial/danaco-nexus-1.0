import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ApiProblems,
  ApiZodBody,
  ApiZodQuery,
  ApiZodResponse,
  CurrentPrincipal,
  ForbiddenError,
  RequireScopes,
  ZodBody,
  ZodQuery,
  type Principal,
} from '@nexus/service-kit';
import { z } from 'zod';
import { AccountsService, toProfile } from '../accounts/accounts.service.js';
import { AuditService } from '../audit/audit.service.js';
import { webauthnOptionsSchema, webauthnResponseSchema } from '../auth/auth.schemas.js';
import { passwordSchema } from '../auth/password.js';
import { Meta, type RequestMeta } from '../common/request-meta.js';
import { RateLimit } from '../common/rate-limit.guard.js';
import { TotpService } from '../mfa/totp.service.js';
import { PasskeysService } from '../passkeys/passkeys.service.js';
import {
  auditEventSchema,
  backupCodesSchema,
  deviceSchema,
  itemsOf,
  meSchema,
  passkeySchema,
  profileSchema,
  sessionSchema,
  totpSetupSchema,
} from './me.schemas.js';
import { SessionsService } from './sessions.service.js';

const profilePatchSchema = z.object({
  displayName: z.string().trim().min(1).max(100).optional(),
  locale: z.enum(['pl', 'en']).optional(),
});
const passwordChangeSchema = z.object({
  currentPassword: z.string().max(256).optional(),
  newPassword: passwordSchema,
});
const totpCodeSchema = z.object({ code: z.string().regex(/^\d{6}$/) });
const passkeyRegisterSchema = z.object({
  handle: z.string().min(10),
  name: z.string().trim().min(1).max(64),
  response: webauthnResponseSchema,
});
const passkeyRenameSchema = z.object({ name: z.string().trim().min(1).max(64) });
const auditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.coerce.number().int().positive().optional(),
});

/**
 * Sensitive changes need a recent strong sign-in. MFA-protected accounts must have used their
 * second factor in the current session (amr contains otp, rec or hwk).
 */
function requireStrongSession(principal: Principal, hasMfa: boolean): void {
  if (hasMfa && !principal.amr.some((m) => ['otp', 'rec', 'hwk'].includes(m))) {
    throw new ForbiddenError(
      'step_up_required',
      'Sign in with your second factor to change security settings',
    );
  }
}

@ApiTags('me')
@ApiBearerAuth('bearer')
@RequireScopes('nexus.account')
@Controller('v1/me')
export class MeController {
  constructor(
    private readonly accounts: AccountsService,
    private readonly totp: TotpService,
    private readonly passkeys: PasskeysService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiZodResponse(200, meSchema, 'Profile, plan and second-factor summary')
  @ApiProblems(401)
  async profile(@CurrentPrincipal() principal: Principal) {
    const account = await this.accounts.findById(principal.accountId);
    return {
      ...toProfile(account),
      plan: principal.plan,
      mfa: {
        totp: await this.totp.isEnabled(account.id),
        passkeys: await this.passkeys.count(account.id),
        backupCodesRemaining: await this.totp.remainingBackupCodes(account.id),
      },
    };
  }

  @Patch()
  @ApiZodBody(profilePatchSchema)
  @ApiZodResponse(200, profileSchema, 'Updated profile')
  @ApiProblems(401, 422)
  async updateProfile(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(profilePatchSchema) body: z.infer<typeof profilePatchSchema>,
  ) {
    return this.accounts.updateProfile(principal.accountId, body);
  }

  @Post('email/resend-verification')
  @HttpCode(202)
  @RateLimit({ name: 'resend-verification', limit: 5, windowSeconds: 3600 })
  @ApiZodResponse(202, z.object({ status: z.literal('verification_sent') }), 'E-mail sent')
  @ApiProblems(401, 409, 429)
  async resendVerification(@CurrentPrincipal() principal: Principal) {
    await this.accounts.resendVerification(principal.accountId);
    return { status: 'verification_sent' as const };
  }

  @Post('password')
  @HttpCode(204)
  @RateLimit({ name: 'password-change', limit: 10, windowSeconds: 3600 })
  @ApiZodBody(passwordChangeSchema)
  @ApiProblems(401, 422, 429)
  async changePassword(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(passwordChangeSchema) body: z.infer<typeof passwordChangeSchema>,
    @Meta() meta: RequestMeta,
  ) {
    await this.accounts.changePassword(
      principal.accountId,
      principal.sessionId,
      body.currentPassword,
      body.newPassword,
      meta,
    );
  }

  @Post('mfa/totp/setup')
  @ApiZodResponse(201, totpSetupSchema, 'Secret to enrol in an authenticator app')
  @ApiProblems(401, 403, 409)
  async totpSetup(@CurrentPrincipal() principal: Principal) {
    requireStrongSession(principal, (await this.passkeys.count(principal.accountId)) > 0);
    return this.totp.setup(principal.accountId);
  }

  @Post('mfa/totp/confirm')
  @ApiZodBody(totpCodeSchema)
  @ApiZodResponse(201, backupCodesSchema, 'Authenticator enabled; one-time backup codes')
  @ApiProblems(401, 404, 409, 422)
  async totpConfirm(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(totpCodeSchema) body: z.infer<typeof totpCodeSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return { backupCodes: await this.totp.confirm(principal.accountId, body.code, meta) };
  }

  @Delete('mfa/totp')
  @HttpCode(204)
  @ApiProblems(401, 403)
  async totpDisable(@CurrentPrincipal() principal: Principal, @Meta() meta: RequestMeta) {
    requireStrongSession(principal, await this.totp.isEnabled(principal.accountId));
    await this.totp.disable(principal.accountId, meta);
  }

  @Post('mfa/backup-codes')
  @ApiZodResponse(201, backupCodesSchema, 'New backup codes; previous ones stop working')
  @ApiProblems(401, 403)
  async regenerateBackupCodes(@CurrentPrincipal() principal: Principal, @Meta() meta: RequestMeta) {
    const enabled = await this.totp.isEnabled(principal.accountId);
    if (!enabled) throw new ForbiddenError('totp_not_enabled', 'Enable an authenticator app first');
    requireStrongSession(principal, enabled);
    return { backupCodes: await this.totp.regenerateBackupCodes(principal.accountId, meta) };
  }

  @Get('passkeys')
  @ApiZodResponse(200, itemsOf(passkeySchema), 'Registered passkeys')
  async listPasskeys(@CurrentPrincipal() principal: Principal) {
    return { items: await this.passkeys.list(principal.accountId) };
  }

  @Post('passkeys/options')
  @ApiZodResponse(201, webauthnOptionsSchema, 'Registration options for a new passkey')
  @ApiProblems(401, 403)
  async passkeyOptions(@CurrentPrincipal() principal: Principal) {
    requireStrongSession(principal, await this.totp.isEnabled(principal.accountId));
    return this.passkeys.registrationOptions(principal.accountId);
  }

  @Post('passkeys')
  @ApiZodBody(passkeyRegisterSchema)
  @ApiZodResponse(201, passkeySchema, 'Registered passkey')
  @ApiProblems(401, 422)
  async registerPasskey(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(passkeyRegisterSchema) body: z.infer<typeof passkeyRegisterSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return this.passkeys.register(
      principal.accountId,
      body.handle,
      body.response as never,
      body.name,
      meta,
    );
  }

  @Patch('passkeys/:id')
  @HttpCode(204)
  @ApiZodBody(passkeyRenameSchema)
  @ApiProblems(401, 404, 422)
  async renamePasskey(
    @CurrentPrincipal() principal: Principal,
    @Param('id') id: string,
    @ZodBody(passkeyRenameSchema) body: z.infer<typeof passkeyRenameSchema>,
  ) {
    await this.passkeys.rename(principal.accountId, id, body.name);
  }

  @Delete('passkeys/:id')
  @HttpCode(204)
  @ApiProblems(401, 403, 404)
  async removePasskey(
    @CurrentPrincipal() principal: Principal,
    @Param('id') id: string,
    @Meta() meta: RequestMeta,
  ) {
    requireStrongSession(principal, true);
    await this.passkeys.remove(principal.accountId, id, meta);
  }

  @Get('sessions')
  @ApiZodResponse(200, itemsOf(sessionSchema), 'Active sessions, most recently used first')
  async listSessions(@CurrentPrincipal() principal: Principal) {
    return { items: await this.sessions.list(principal.accountId, principal.sessionId) };
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  @ApiProblems(401, 404)
  async revokeSession(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Meta() meta: RequestMeta,
  ) {
    await this.sessions.revoke(principal.accountId, id, meta);
  }

  @Delete('sessions')
  @ApiZodResponse(200, z.object({ revoked: z.number().int() }), 'Number of revoked sessions')
  @ApiProblems(401)
  async revokeOtherSessions(@CurrentPrincipal() principal: Principal, @Meta() meta: RequestMeta) {
    return {
      revoked: await this.sessions.revokeOthers(principal.accountId, principal.sessionId, meta),
    };
  }

  @Get('devices')
  @ApiZodResponse(200, itemsOf(deviceSchema), 'Devices signed in to the browser')
  async listDevices(@CurrentPrincipal() principal: Principal) {
    return { items: await this.sessions.listDevices(principal.accountId) };
  }

  @Delete('devices/:id')
  @HttpCode(204)
  @ApiProblems(401, 404)
  async removeDevice(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Meta() meta: RequestMeta,
  ) {
    await this.sessions.removeDevice(principal.accountId, id, meta);
  }

  @Get('audit')
  @ApiZodQuery(auditQuerySchema)
  @ApiZodResponse(
    200,
    z.object({ items: z.array(auditEventSchema), nextCursor: z.string().nullable() }),
    'Security events, newest first',
  )
  async auditLog(
    @CurrentPrincipal() principal: Principal,
    @ZodQuery(auditQuerySchema) query: z.infer<typeof auditQuerySchema>,
  ) {
    const items = await this.audit.list(principal.accountId, query.limit, query.before);
    return { items, nextCursor: items.length === query.limit ? String(items.at(-1)!.id) : null };
  }
}
