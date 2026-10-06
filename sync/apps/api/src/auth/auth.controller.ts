import { Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ApiProblems,
  ApiZodBody,
  ApiZodResponse,
  CurrentPrincipal,
  Public,
  RequireScopes,
  ZodBody,
  type Principal,
} from '@nexus/service-kit';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AccountsService } from '../accounts/accounts.service.js';
import { Meta, type RequestMeta } from '../common/request-meta.js';
import { RateLimit } from '../common/rate-limit.guard.js';
import { PasskeysService } from '../passkeys/passkeys.service.js';
import { TokensService } from '../tokens/tokens.service.js';
import {
  authenticatedSchema,
  forgotSchema,
  loginResponseSchema,
  loginSchema,
  mfaCodeSchema,
  mfaPasskeyOptionsSchema,
  mfaPasskeySchema,
  passkeyLoginSchema,
  registerSchema,
  resetSchema,
  serviceTokenResponseSchema,
  serviceTokenSchema,
  tokenSchema,
  webauthnOptionsSchema,
} from './auth.schemas.js';
import { AuthService, type LoginOutcome } from './auth.service.js';
import { SessionCookies } from './session-cookies.js';

@ApiTags('auth')
@Controller('v1/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly accounts: AccountsService,
    private readonly passkeys: PasskeysService,
    private readonly tokens: TokensService,
    private readonly cookies: SessionCookies,
  ) {}

  private respond(reply: FastifyReply, outcome: LoginOutcome) {
    if (outcome.kind === 'mfa')
      return {
        status: 'mfa_required' as const,
        challengeId: outcome.challengeId,
        methods: outcome.methods,
      };
    const csrfToken = this.cookies.set(reply, outcome.refreshToken);
    return {
      status: 'authenticated' as const,
      accessToken: outcome.accessToken,
      expiresIn: outcome.expiresIn,
      csrfToken,
      accountId: outcome.accountId,
    };
  }

  @Public()
  @Post('register')
  @HttpCode(202)
  @RateLimit({ name: 'register', limit: 10, windowSeconds: 3600 })
  @ApiZodBody(registerSchema)
  @ApiZodResponse(
    202,
    z.object({ status: z.literal('verification_sent') }),
    'Verification e-mail sent (also returned for existing addresses)',
  )
  @ApiProblems(422, 429)
  async register(
    @ZodBody(registerSchema) body: z.infer<typeof registerSchema>,
    @Meta() meta: RequestMeta,
  ) {
    await this.accounts.register(body, meta);
    return { status: 'verification_sent' as const };
  }

  @Public()
  @Post('verify-email')
  @HttpCode(200)
  @RateLimit({ name: 'verify-email', limit: 20, windowSeconds: 3600 })
  @ApiZodBody(tokenSchema)
  @ApiZodResponse(200, z.object({ status: z.literal('verified') }), 'E-mail address confirmed')
  @ApiProblems(401, 422, 429)
  async verifyEmail(
    @ZodBody(tokenSchema) body: z.infer<typeof tokenSchema>,
    @Meta() meta: RequestMeta,
  ) {
    await this.accounts.verifyEmail(body.token, meta);
    return { status: 'verified' as const };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @RateLimit({ name: 'login', limit: 20, windowSeconds: 60 })
  @ApiZodBody(loginSchema)
  @ApiZodResponse(200, loginResponseSchema, 'Signed in, or a second factor is required')
  @ApiProblems(401, 422, 423, 429)
  async login(
    @ZodBody(loginSchema) body: z.infer<typeof loginSchema>,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    return this.respond(reply, await this.auth.passwordLogin(body.email, body.password, meta));
  }

  @Public()
  @Post('mfa/verify')
  @HttpCode(200)
  @RateLimit({ name: 'mfa', limit: 20, windowSeconds: 300 })
  @ApiZodBody(mfaCodeSchema)
  @ApiZodResponse(200, authenticatedSchema, 'Signed in')
  @ApiProblems(401, 422, 429)
  async mfaVerify(
    @ZodBody(mfaCodeSchema) body: z.infer<typeof mfaCodeSchema>,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    return this.respond(
      reply,
      await this.auth.completeMfaWithCode(body.challengeId, body.method, body.code, meta),
    );
  }

  @Public()
  @Post('mfa/passkey/options')
  @HttpCode(200)
  @ApiZodBody(mfaPasskeyOptionsSchema)
  @ApiZodResponse(200, webauthnOptionsSchema, 'Assertion options for the second factor')
  @ApiProblems(401, 422)
  async mfaPasskeyOptions(
    @ZodBody(mfaPasskeyOptionsSchema) body: z.infer<typeof mfaPasskeyOptionsSchema>,
  ) {
    return this.auth.mfaPasskeyOptions(body.challengeId);
  }

  @Public()
  @Post('mfa/passkey/verify')
  @HttpCode(200)
  @RateLimit({ name: 'mfa', limit: 20, windowSeconds: 300 })
  @ApiZodBody(mfaPasskeySchema)
  @ApiZodResponse(200, authenticatedSchema, 'Signed in')
  @ApiProblems(401, 422, 429)
  async mfaPasskey(
    @ZodBody(mfaPasskeySchema) body: z.infer<typeof mfaPasskeySchema>,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    return this.respond(
      reply,
      await this.auth.completeMfaWithPasskey(
        body.challengeId,
        body.handle,
        body.response as never,
        meta,
      ),
    );
  }

  @Public()
  @Post('passkeys/options')
  @HttpCode(200)
  @RateLimit({ name: 'passkey-login', limit: 30, windowSeconds: 60 })
  @ApiZodResponse(200, webauthnOptionsSchema, 'Assertion options for a discoverable credential')
  async passkeyOptions() {
    return this.passkeys.authenticationOptions(null);
  }

  @Public()
  @Post('passkeys/verify')
  @HttpCode(200)
  @RateLimit({ name: 'passkey-login', limit: 30, windowSeconds: 60 })
  @ApiZodBody(passkeyLoginSchema)
  @ApiZodResponse(200, loginResponseSchema, 'Signed in, or a second factor is required')
  @ApiProblems(401, 422, 429)
  async passkeyLogin(
    @ZodBody(passkeyLoginSchema) body: z.infer<typeof passkeyLoginSchema>,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    return this.respond(
      reply,
      await this.auth.passkeyLogin(body.handle, body.response as never, meta),
    );
  }

  /** Rotates the portal refresh token (cookie) and returns a new access token. */
  @Public()
  @Post('refresh')
  @HttpCode(200)
  @RateLimit({ name: 'refresh', limit: 60, windowSeconds: 60 })
  @ApiZodResponse(200, authenticatedSchema, 'New access token; cookies rotated')
  @ApiProblems(401, 403, 429)
  async refresh(
    @Req() request: FastifyRequest,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const current = this.cookies.requireWithCsrf(request);
    try {
      const result = await this.auth.refresh(current, meta);
      const csrfToken = this.cookies.set(reply, result.refreshToken);
      return {
        status: 'authenticated' as const,
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        csrfToken,
        accountId: result.accountId,
      };
    } catch (error) {
      this.cookies.clear(reply);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiProblems(401, 403)
  async logout(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    const current = this.cookies.requireWithCsrf(request);
    await this.tokens.revokeRefreshToken(current);
    this.cookies.clear(reply);
  }

  @Public()
  @Post('password/forgot')
  @HttpCode(202)
  @RateLimit({ name: 'forgot', limit: 5, windowSeconds: 3600 })
  @ApiZodBody(forgotSchema)
  @ApiZodResponse(
    202,
    z.object({ status: z.literal('reset_sent_if_registered') }),
    'Reset link sent when the address is registered',
  )
  @ApiProblems(422, 429)
  async forgot(
    @ZodBody(forgotSchema) body: z.infer<typeof forgotSchema>,
    @Meta() meta: RequestMeta,
  ) {
    await this.accounts.requestPasswordReset(body.email, meta);
    return { status: 'reset_sent_if_registered' as const };
  }

  @Public()
  @Post('password/reset')
  @HttpCode(200)
  @RateLimit({ name: 'reset', limit: 10, windowSeconds: 3600 })
  @ApiZodBody(resetSchema)
  @ApiZodResponse(200, z.object({ status: z.literal('password_reset') }), 'Password changed')
  @ApiProblems(401, 422, 429)
  async reset(@ZodBody(resetSchema) body: z.infer<typeof resetSchema>, @Meta() meta: RequestMeta) {
    await this.accounts.resetPassword(body.token, body.password, meta);
    return { status: 'password_reset' as const };
  }

  /**
   * Access token of the same session for another Nexus API (ADR-0023): portals of Cloud and the
   * assistant share the portal origin and exchange the Account token instead of holding secrets.
   */
  @Post('service-token')
  @HttpCode(200)
  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @RateLimit({ name: 'service-token', limit: 120, windowSeconds: 60 })
  @ApiZodBody(serviceTokenSchema)
  @ApiZodResponse(200, serviceTokenResponseSchema, 'Access token for the requested service')
  @ApiProblems(401, 403, 422, 429)
  async serviceToken(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(serviceTokenSchema) body: z.infer<typeof serviceTokenSchema>,
  ) {
    const { accessToken, expiresIn } = await this.tokens.issueAccessToken(
      principal.accountId,
      principal.sessionId,
      body.audience,
      [`nexus.${body.audience}`],
      principal.amr,
    );
    return { accessToken, expiresIn, audience: body.audience };
  }

  /** CSRF token of the current portal session (after a reload the portal reads it from here). */
  @Public()
  @Get('session')
  @ApiZodResponse(
    200,
    z.object({ signedIn: z.boolean(), csrfToken: z.string().optional() }),
    'Whether a portal session cookie is present',
  )
  async session(@Req() request: FastifyRequest) {
    const refresh = this.cookies.peek(request);
    return {
      signedIn: Boolean(refresh),
      ...(refresh ? { csrfToken: this.cookies.csrfFor(refresh) } : {}),
    };
  }
}
