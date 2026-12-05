// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/oauth/oauth.controller.ts
// Responsibility:   Implements oauth.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type ArgumentsHost,
  Catch,
  Controller,
  type ExceptionFilter,
  Get,
  Header,
  HttpCode,
  Post,
  Query,
  Req,
  UseFilters,
} from '@nestjs/common';
import { ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { ApiZodBody, bearerToken, DomainError, Public, ZodBody } from '@nexus/service-kit';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Meta, type RequestMeta } from '../common/request-meta.js';
import { RateLimit } from '../common/rate-limit.guard.js';
import { BackchannelLogoutService } from './backchannel-logout.service.js';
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

const tokenBody = z.discriminatedUnion('grant_type', [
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

const logoutBody = z.object({ logout_token: z.string().max(8192) });

@ApiTags('oauth')
@UseFilters(OAuthErrorFilter)
@Controller()
export class OAuthController {
  constructor(
    private readonly oauth: OAuthService,
    private readonly backchannelLogout: BackchannelLogoutService,
  ) {}

  /** Back-channel logout of Nexus Home (OpenID Connect Back-Channel Logout 1.0): 200 or 400, never a redirect. */
  @Public()
  @Post('oauth2/backchannel-logout')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @RateLimit({ name: 'oauth-backchannel-logout', limit: 60, windowSeconds: 60 })
  @ApiZodBody(logoutBody, 'application/x-www-form-urlencoded with logout_token')
  async logout(@ZodBody(logoutBody) body: z.infer<typeof logoutBody>, @Meta() meta: RequestMeta) {
    await this.backchannelLogout.receive(body.logout_token, meta);
  }

  @Public()
  @Post('oauth2/v4/token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @RateLimit({ name: 'oauth-token', limit: 120, windowSeconds: 60 })
  @ApiZodBody(tokenBody, 'application/x-www-form-urlencoded as in RFC 6749')
  async token(@ZodBody(tokenBody) body: z.infer<typeof tokenBody>, @Meta() meta: RequestMeta) {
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
