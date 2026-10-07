import {
  type ArgumentsHost,
  Catch,
  Controller,
  type ExceptionFilter,
  Get,
  Header,
  HttpCode,
  Inject,
  Post,
  Query,
  Req,
  Res,
  UseFilters,
} from '@nestjs/common';
import { ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import {
  ApiZodBody,
  ApiZodQuery,
  bearerToken,
  DomainError,
  Public,
  ZodBody,
  ZodQuery,
} from '@nexus/service-kit';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { SessionCookies } from '../auth/session-cookies.js';
import { Meta, type RequestMeta } from '../common/request-meta.js';
import { RateLimit } from '../common/rate-limit.guard.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { OAuthError, OAuthService, TOKEN_EXCHANGE_GRANT } from './oauth.service.js';

/**
 * Access token of a Gaia-style call: `Bearer`, or `OAuth` as Chromium's GaiaOAuthClient sends it to
 * the user info endpoint (without it the browser never learns the account's hosted domain).
 */
function gaiaAccessToken(request: FastifyRequest): string | undefined {
  const [scheme, value] = (request.headers.authorization ?? '').split(' ');
  return scheme?.toLowerCase() === 'oauth' && value ? value : bearerToken(request);
}

/** OAuth endpoints answer with RFC 6749 error objects, not Problem Details. */
@Catch(DomainError)
class OAuthErrorFilter implements ExceptionFilter {
  catch(exception: DomainError, host: ArgumentsHost): void {
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    const error =
      exception instanceof OAuthError
        ? exception.error
        : exception.status === 401
          ? 'invalid_token'
          : 'invalid_request';
    void reply
      .status(
        exception instanceof OAuthError ? exception.status : exception.status >= 500 ? 500 : 400,
      )
      .header('Cache-Control', 'no-store')
      .send({ error, error_description: exception.detail ?? exception.title });
  }
}

const authorizeQuery = z.object({
  client_id: z.string(),
  redirect_uri: z.string(),
  response_type: z.literal('code'),
  scope: z.string().max(2000).default('openid email profile'),
  state: z.string().min(8).max(512),
  code_challenge: z.string(),
  code_challenge_method: z.string(),
  device_name: z.string().max(100).optional(),
  platform: z.enum(['windows', 'macos', 'linux', 'unknown']).optional(),
});

const tokenBody = z.discriminatedUnion('grant_type', [
  z.object({
    grant_type: z.literal('authorization_code'),
    client_id: z.string(),
    client_secret: z.string().optional(),
    code: z.string(),
    code_verifier: z.string().min(43).max(128),
    redirect_uri: z.string(),
  }),
  z.object({
    grant_type: z.literal(TOKEN_EXCHANGE_GRANT),
    client_id: z.string(),
    subject_token: z.string().max(8192),
    subject_token_type: z.literal('urn:ietf:params:oauth:token-type:access_token'),
    /** ID token of the same Nexus Home sign-in: names the account (e-mail, name). */
    actor_token: z.string().max(8192),
    actor_token_type: z.literal('urn:ietf:params:oauth:token-type:id_token'),
    device_name: z.string().max(100).optional(),
  }),
  z.object({
    grant_type: z.literal('refresh_token'),
    client_id: z.string(),
    client_secret: z.string().optional(),
    refresh_token: z.string(),
    scope: z.string().optional(),
  }),
]);

@ApiTags('oauth')
@UseFilters(OAuthErrorFilter)
@Controller()
export class OAuthController {
  constructor(
    private readonly oauth: OAuthService,
    private readonly cookies: SessionCookies,
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
  ) {}

  /**
   * Browser sign-in entry point. With a portal session the code is issued at once; otherwise the
   * user signs in on the portal, which returns here afterwards.
   */
  @Public()
  @Get('oauth2/authorize')
  @ApiZodQuery(authorizeQuery)
  async authorize(
    @ZodQuery(authorizeQuery) query: z.infer<typeof authorizeQuery>,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
    @Meta() meta: RequestMeta,
  ) {
    const authorizeRequest = {
      clientId: query.client_id,
      redirectUri: query.redirect_uri,
      scope: query.scope,
      state: query.state,
      codeChallenge: query.code_challenge,
      codeChallengeMethod: query.code_challenge_method,
      deviceName: query.device_name,
      platform: query.platform,
    };
    this.oauth.validateAuthorizeRequest(authorizeRequest);
    const session = await this.oauth.accountForPortalSession(this.cookies.peek(request), meta);
    if (!session) {
      const next = request.url;
      return reply
        .status(302)
        .header('Location', `${this.config.PORTAL_ORIGIN}/signin?next=${encodeURIComponent(next)}`)
        .send();
    }
    const code = await this.oauth.issueCode(session.accountId, authorizeRequest, session.amr, meta);
    const location = new URL(authorizeRequest.redirectUri);
    location.searchParams.set('code', code);
    location.searchParams.set('state', authorizeRequest.state);
    return reply.status(302).header('Location', location.toString()).send();
  }

  /** Landing page of the redirect; the browser intercepts it before it renders. */
  @Public()
  @ApiExcludeEndpoint()
  @Get('browser-signin/complete')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  complete() {
    return '<!doctype html><html lang="en"><meta charset="utf-8"><title>Nexus One</title><p>Signed in to Nexus One. You can close this tab.</p></html>';
  }

  @Public()
  @Post('oauth2/v4/token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @RateLimit({ name: 'oauth-token', limit: 120, windowSeconds: 60 })
  @ApiZodBody(tokenBody, 'application/x-www-form-urlencoded as in RFC 6749')
  async token(@ZodBody(tokenBody) body: z.infer<typeof tokenBody>, @Meta() meta: RequestMeta) {
    if (body.grant_type === 'authorization_code') {
      return this.oauth.exchangeCode(
        {
          clientId: body.client_id,
          code: body.code,
          codeVerifier: body.code_verifier,
          redirectUri: body.redirect_uri,
        },
        meta,
      );
    }
    if (body.grant_type === TOKEN_EXCHANGE_GRANT) {
      return this.oauth.exchangeHomeToken(
        {
          clientId: body.client_id,
          subjectToken: body.subject_token,
          idToken: body.actor_token,
          deviceName: body.device_name,
        },
        meta,
      );
    }
    return this.oauth.refresh(
      { clientId: body.client_id, refreshToken: body.refresh_token, scope: body.scope },
      meta,
    );
  }

  @Public()
  @Get('oauth2/v1/userinfo')
  async userInfo(@Req() request: FastifyRequest) {
    const token = gaiaAccessToken(request);
    if (!token) throw new OAuthError('invalid_token', 'Missing bearer token', 401);
    return this.oauth.userInfo(token);
  }

  /** Form body `names=…&names=…`, sent as POST with `X-HTTP-Method-Override: GET`. */
  @Public()
  @ApiExcludeEndpoint()
  @Post('v1/accountcapabilities::batchGet')
  @HttpCode(200)
  async accountCapabilities(@Req() request: FastifyRequest) {
    const token = gaiaAccessToken(request);
    if (!token) throw new OAuthError('invalid_token', 'Missing bearer token', 401);
    const body = (request.body ?? {}) as { names?: string | string[] };
    const names = (Array.isArray(body.names) ? body.names : [body.names])
      .filter((name): name is string => typeof name === 'string')
      .slice(0, 100);
    return this.oauth.accountCapabilities(token, names);
  }

  @Public()
  @Get('oauth2/v2/tokeninfo')
  async tokenInfo(
    @Query('access_token') accessToken: string | undefined,
    @Req() request: FastifyRequest,
  ) {
    const token = accessToken ?? gaiaAccessToken(request);
    if (!token) throw new OAuthError('invalid_request', 'access_token is required');
    return this.oauth.tokenInfo(token);
  }

  @Public()
  @Post('oauth2/revoke')
  @HttpCode(200)
  async revoke(@ZodBody(z.object({ token: z.string() })) body: { token: string }) {
    await this.oauth.revoke(body.token);
    return {};
  }
}
