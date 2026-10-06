import { randomBytes } from 'node:crypto';
import { Controller, Get, Inject, Param, Post, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { AuthenticationResponseJSON } from '@simplewebauthn/server';
import type { Request, Response } from 'express';
import type { Redis } from 'ioredis';
import type { InteractionResults } from 'oidc-provider';
import { z } from 'zod';
import { AuthenticationService } from '../authentication/authentication.service.js';
import { DomainError, failure } from '../common/errors.js';
import { contextOf } from '../common/request-context.js';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import type { User } from '../database/schema.js';
import { TotpService } from '../mfa/totp.service.js';
import { WebauthnService } from '../mfa/webauthn.service.js';
import { ProviderHost } from '../oidc/provider-host.service.js';
import { VALKEY } from '../rate-limit/rate-limit.service.js';
import { SecurityLogService } from '../security-log/security-log.service.js';
import { UsersRepository } from '../users/users.repository.js';
import {
  consentView,
  enrollView,
  errorView,
  localeFromHeader,
  loginView,
  secondFactorView,
  type ViewLocale,
} from './views.js';

const PENDING_TTL_SECONDS = 600;

interface PendingLogin {
  userId: string;
  amr: string[];
}

const LoginForm = z.object({ email: z.string().max(254), password: z.string().max(256) });
const SecondFactorForm = z.object({ method: z.enum(['totp', 'backup_code']), code: z.string().max(64) });
const EnrollForm = z.object({ code: z.string().max(16) });

/**
 * Origin of the client's redirect URI (already validated by the provider against the registration).
 * Browsers apply `form-action` to the redirects that follow a form post, and a finished sign-in
 * ends with a redirect to the client, so that origin has to be allowed next to our own.
 */
export function redirectOrigin(params: Record<string, unknown>): string | null {
  const uri = params['redirect_uri'];
  const url = typeof uri === 'string' ? URL.parse(uri) : null;
  return url && (url.protocol === 'https:' || url.protocol === 'http:') ? url.origin : null;
}

function securityHeaders(response: Response, nonce: string): void {
  const client = (response.locals as { formOrigin?: string | null }).formOrigin;
  const formAction = client ? `'self' ${client}` : `'self'`;
  response.setHeader(
    'Content-Security-Policy',
    `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; form-action ${formAction}; frame-ancestors 'none'; base-uri 'none'`,
  );
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
}

/**
 * Sign-in interactions of the OIDC provider: password, second factor, passkey, forced MFA enrollment and
 * consent for third-party clients. A user who passed the password step but not yet the second factor
 * is remembered in Valkey under the interaction id for ten minutes — nothing is written to the session
 * until authentication is complete.
 */
@ApiExcludeController()
@Controller('interaction')
export class InteractionController {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(VALKEY) private readonly valkey: Redis,
    private readonly host: ProviderHost,
    private readonly authentication: AuthenticationService,
    private readonly users: UsersRepository,
    private readonly totp: TotpService,
    private readonly webauthn: WebauthnService,
    private readonly securityLog: SecurityLogService,
  ) {}

  private render(response: Response, status: number, build: (nonce: string) => string): void {
    const nonce = randomBytes(16).toString('base64');
    securityHeaders(response, nonce);
    response.status(status).type('html').send(build(nonce));
  }

  private locale(request: Request): ViewLocale {
    return localeFromHeader(request.headers['accept-language']);
  }

  private pendingKey(uid: string): string {
    return `nexus-accounts:interaction:${uid}:pending`;
  }

  private async pending(uid: string): Promise<PendingLogin | null> {
    const value = await this.valkey.get(this.pendingKey(uid));
    return value ? (JSON.parse(value) as PendingLogin) : null;
  }

  private async details(request: Request, response: Response) {
    const interaction = await this.host.current.interactionDetails(request, response);
    (response.locals as { formOrigin?: string | null }).formOrigin = redirectOrigin(interaction.params);
    return interaction;
  }

  private async clientName(clientId: unknown): Promise<string> {
    const client = typeof clientId === 'string' ? await this.host.current.Client.find(clientId) : undefined;
    return client?.clientName ?? 'Nexus';
  }

  private async finish(request: Request, response: Response, result: InteractionResults): Promise<void> {
    await this.host.current.interactionFinished(request, response, result, {
      mergeWithLastSubmission: false,
    });
  }

  private async complete(
    request: Request,
    response: Response,
    uid: string,
    user: User,
    amr: string[],
  ): Promise<void> {
    await this.valkey.del(this.pendingKey(uid));
    await this.securityLog.record('login_success', user.id, contextOf(request), { amr });
    await this.finish(request, response, {
      login: {
        accountId: user.id,
        amr,
        acr: amr.length > 1 || amr.includes('hwk') ? 'urn:nexus:acr:mfa' : 'urn:nexus:acr:password',
        remember: true,
      },
    });
  }

  /** After primary authentication: finish, ask for a second factor, or force enrollment. */
  private async continueAfterPrimary(
    request: Request,
    response: Response,
    uid: string,
    user: User,
    amr: string[],
  ): Promise<void> {
    const state = await this.authentication.secondFactorState(user);
    if (!state.required || amr.includes('hwk')) {
      await this.complete(request, response, uid, user, amr);
      return;
    }
    await this.valkey.set(
      this.pendingKey(uid),
      JSON.stringify({ userId: user.id, amr } satisfies PendingLogin),
      'EX',
      PENDING_TTL_SECONDS,
    );
    if (state.enrollmentRequired) {
      const enrollment = await this.totp.begin(user.id, user.email);
      this.render(response, 200, (nonce) => enrollView(this.locale(request), nonce, uid, enrollment.secret));
      return;
    }
    this.render(response, 200, (nonce) => secondFactorView(this.locale(request), nonce, uid, state.methods));
  }

  @Get(':uid')
  async show(@Param('uid') uid: string, @Req() request: Request, @Res() response: Response): Promise<void> {
    try {
      const interaction = await this.details(request, response);
      if (interaction.uid !== uid)
        throw new DomainError('interaction_mismatch', 400, 'The sign-in request does not match.');
      const clientName = await this.clientName(interaction.params['client_id']);
      if (interaction.prompt.name === 'consent') {
        const details = interaction.prompt.details as {
          missingOIDCScope?: string[];
          missingResourceScopes?: Record<string, string[]>;
        };
        const scopes = [
          ...(details.missingOIDCScope ?? []),
          ...Object.values(details.missingResourceScopes ?? {}).flat(),
        ];
        this.render(response, 200, (nonce) =>
          consentView(this.locale(request), nonce, uid, clientName, scopes),
        );
        return;
      }
      const hint =
        typeof interaction.params['login_hint'] === 'string' ? interaction.params['login_hint'] : '';
      this.render(response, 200, (nonce) =>
        loginView(this.locale(request), nonce, uid, clientName, this.config.ACCOUNT_CENTER_URL, hint),
      );
    } catch (error) {
      this.render(response, 400, (nonce) =>
        errorView(
          this.locale(request),
          nonce,
          failure(error, 'The sign-in request has expired. Start again from the application.').message,
        ),
      );
    }
  }

  @Post(':uid/login')
  async login(@Param('uid') uid: string, @Req() request: Request, @Res() response: Response): Promise<void> {
    const interaction = await this.details(request, response).catch(() => null);
    if (!interaction || interaction.uid !== uid) {
      this.render(response, 400, (nonce) =>
        errorView(
          this.locale(request),
          nonce,
          'The sign-in request has expired. Start again from the application.',
        ),
      );
      return;
    }
    const form = LoginForm.safeParse(request.body);
    const email = form.success ? form.data.email : '';
    try {
      if (!form.success)
        throw new DomainError('invalid_credentials', 401, 'The e-mail address or password is incorrect.');
      const user = await this.authentication.authenticatePassword(
        form.data.email,
        form.data.password,
        contextOf(request),
      );
      await this.continueAfterPrimary(request, response, uid, user, ['pwd']);
    } catch (error) {
      const { message, status } = failure(error, 'Sign-in failed.');
      const clientName = await this.clientName(interaction.params['client_id']);
      this.render(response, status, (nonce) =>
        loginView(
          this.locale(request),
          nonce,
          uid,
          clientName,
          this.config.ACCOUNT_CENTER_URL,
          email,
          message,
        ),
      );
    }
  }

  @Post(':uid/mfa')
  async secondFactor(
    @Param('uid') uid: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const pending = await this.pending(uid);
    const user = pending ? await this.users.byId(pending.userId) : undefined;
    if (!pending || !user) {
      this.render(response, 400, (nonce) =>
        errorView(
          this.locale(request),
          nonce,
          'The sign-in request has expired. Start again from the application.',
        ),
      );
      return;
    }
    const form = SecondFactorForm.safeParse(request.body);
    try {
      if (!form.success)
        throw new DomainError('invalid_second_factor', 401, 'The verification code is incorrect.');
      await this.authentication.verifySecondFactor(
        user,
        form.data.method,
        form.data.code,
        contextOf(request),
      );
      await this.complete(request, response, uid, user, [
        ...pending.amr,
        form.data.method === 'totp' ? 'otp' : 'mca',
      ]);
    } catch (error) {
      const state = await this.authentication.secondFactorState(user);
      const { message, status } = failure(error, 'Verification failed.');
      this.render(response, status, (nonce) =>
        secondFactorView(this.locale(request), nonce, uid, state.methods, message),
      );
    }
  }

  @Post(':uid/enroll')
  async enroll(@Param('uid') uid: string, @Req() request: Request, @Res() response: Response): Promise<void> {
    const pending = await this.pending(uid);
    const user = pending ? await this.users.byId(pending.userId) : undefined;
    if (!pending || !user) {
      this.render(response, 400, (nonce) =>
        errorView(
          this.locale(request),
          nonce,
          'The sign-in request has expired. Start again from the application.',
        ),
      );
      return;
    }
    const form = EnrollForm.safeParse(request.body);
    try {
      if (!form.success)
        throw new DomainError('invalid_second_factor', 401, 'The verification code is incorrect.');
      await this.totp.confirm(user.id, form.data.code.trim());
      await this.securityLog.record('mfa_enabled', user.id, contextOf(request), {
        method: 'totp',
        enforcedByOrganization: true,
      });
      await this.complete(request, response, uid, user, [...pending.amr, 'otp']);
    } catch (error) {
      const enrollment = await this.totp.begin(user.id, user.email);
      const { message } = failure(error, 'Verification failed.');
      this.render(response, 401, (nonce) =>
        enrollView(this.locale(request), nonce, uid, enrollment.secret, message),
      );
    }
  }

  @Post(':uid/passkey/options')
  async passkeyOptions(
    @Param('uid') uid: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const interaction = await this.details(request, response).catch(() => null);
    if (!interaction || interaction.uid !== uid) {
      response
        .status(400)
        .type('application/problem+json')
        .json({ status: 400, code: 'interaction_expired', title: 'The sign-in request has expired.' });
      return;
    }
    const pending = await this.pending(uid);
    response.json(await this.webauthn.authenticationOptions(uid, pending?.userId ?? null));
  }

  @Post(':uid/passkey')
  async passkey(
    @Param('uid') uid: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    try {
      const interaction = await this.details(request, response);
      if (interaction.uid !== uid)
        throw new DomainError('interaction_mismatch', 400, 'The sign-in request does not match.');
      const pending = await this.pending(uid);
      const { userId } = await this.webauthn.authenticate(uid, request.body as AuthenticationResponseJSON);
      if (pending && pending.userId !== userId)
        throw new DomainError('invalid_second_factor', 401, 'The passkey belongs to another account.');
      const user = await this.users.byId(userId);
      if (!user) throw new DomainError('invalid_second_factor', 401, 'The passkey is not registered.');
      const admitted = await this.authentication.admit(user, contextOf(request));
      await this.valkey.del(this.pendingKey(uid));
      await this.securityLog.record('login_success', admitted.id, contextOf(request), {
        amr: ['hwk', 'user'],
      });
      const redirectTo = await this.host.current.interactionResult(
        request,
        response,
        {
          login: {
            accountId: admitted.id,
            amr: [...(pending?.amr ?? []), 'hwk', 'user'],
            acr: 'urn:nexus:acr:mfa',
            remember: true,
          },
        },
        { mergeWithLastSubmission: false },
      );
      response.json({ redirectTo });
    } catch (error) {
      const problem = failure(error, 'The passkey could not be verified.', 'invalid_second_factor', 401);
      response
        .status(problem.status)
        .type('application/problem+json')
        .json({ status: problem.status, code: problem.code, title: problem.message });
    }
  }

  @Post(':uid/consent')
  async consent(
    @Param('uid') uid: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const interaction = await this.details(request, response).catch(() => null);
    if (
      !interaction ||
      interaction.uid !== uid ||
      interaction.prompt.name !== 'consent' ||
      !interaction.session
    ) {
      this.render(response, 400, (nonce) =>
        errorView(this.locale(request), nonce, 'The consent request does not match.'),
      );
      return;
    }
    const provider = this.host.current;
    const details = interaction.prompt.details as {
      missingOIDCScope?: string[];
      missingOIDCClaims?: string[];
      missingResourceScopes?: Record<string, string[]>;
    };
    const grant = interaction.grantId
      ? await provider.Grant.find(interaction.grantId)
      : new provider.Grant({
          accountId: interaction.session.accountId,
          clientId: String(interaction.params['client_id']),
        });
    if (!grant) throw new DomainError('interaction_mismatch', 400, 'The consent request does not match.');
    if (details.missingOIDCScope) grant.addOIDCScope(details.missingOIDCScope.join(' '));
    if (details.missingOIDCClaims) grant.addOIDCClaims(details.missingOIDCClaims);
    for (const [indicator, scopes] of Object.entries(details.missingResourceScopes ?? {}))
      grant.addResourceScope(indicator, scopes.join(' '));
    const grantId = await grant.save();
    await this.finish(request, response, { consent: { grantId } });
  }

  @Post(':uid/abort')
  async abort(@Param('uid') uid: string, @Req() request: Request, @Res() response: Response): Promise<void> {
    await this.valkey.del(this.pendingKey(uid));
    try {
      await this.finish(request, response, {
        error: 'access_denied',
        error_description: 'The user denied the request.',
      });
    } catch {
      // The interaction cookie is gone (expired or never set): nothing is waiting for this answer.
      this.render(response, 400, (nonce) =>
        errorView(
          this.locale(request),
          nonce,
          'The sign-in request has expired. Start again from the application.',
        ),
      );
    }
  }
}
