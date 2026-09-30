import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import {
  ApiProblems,
  ApiZodBody,
  ApiZodResponse,
  CurrentPrincipal,
  DomainError,
  NotFoundError,
  Public,
  randomToken,
  RequireScopes,
  ZodBody,
  type Principal,
} from '@nexus/service-kit';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Redis } from 'ioredis';
import { z } from 'zod';
import { AccountsService } from '../accounts/accounts.service.js';
import { AuthService } from '../auth/auth.service.js';
import { SessionCookies } from '../auth/session-cookies.js';
import { Meta, type RequestMeta } from '../common/request-meta.js';
import { RateLimit } from '../common/rate-limit.guard.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { LOGGER } from '../app.tokens.js';
import type { Logger } from 'pino';
import { PasskeysService } from '../passkeys/passkeys.service.js';
import { VALKEY } from '../tokens/tokens.service.js';
import {
  ExternalIdentityService,
  type CompletedExternalLogin,
} from './external-identity.service.js';
import { OrganizationsService, ssoConfigSchema } from './organizations.service.js';

/** Only same-site relative paths are accepted as post-login destinations (no open redirects). */
export function safeNext(next: unknown): string | undefined {
  return typeof next === 'string' && /^\/(?![/\\])/.test(next) && next.length <= 2048
    ? next
    : undefined;
}

const organizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  domain: z.string(),
  domainVerified: z.boolean(),
  verificationRecord: z.string(),
  ssoProtocol: z.enum(['oidc', 'saml']).nullable(),
  role: z.enum(['owner', 'admin', 'member']).optional(),
});
const discoverySchema = z.union([
  z.object({ sso: z.literal(false) }),
  z.object({
    sso: z.literal(true),
    organizationId: z.uuid(),
    name: z.string(),
    protocol: z.enum(['oidc', 'saml']),
    startUrl: z.url(),
  }),
]);
const identitySchema = z.object({
  id: z.uuid(),
  provider: z.string(),
  email: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(?=.{4,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/),
});

@ApiTags('identity')
@Controller()
export class IdentityController {
  constructor(
    private readonly external: ExternalIdentityService,
    private readonly organizations: OrganizationsService,
    private readonly auth: AuthService,
    private readonly accounts: AccountsService,
    private readonly passkeys: PasskeysService,
    private readonly cookies: SessionCookies,
    @Inject(VALKEY) private readonly valkey: Redis,
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    @Inject(LOGGER) private readonly logger: Logger,
  ) {}

  @Public()
  @Get('v1/auth/providers')
  @ApiZodResponse(
    200,
    z.object({ providers: z.array(z.string()) }),
    'Configured identity providers',
  )
  providers() {
    return { providers: this.external.availableProviders() };
  }

  @Public()
  @Get('v1/auth/oidc/:provider/authorize')
  @RateLimit({ name: 'external-login', limit: 30, windowSeconds: 60 })
  async authorize(
    @Param('provider') provider: string,
    @Query('next') next: string | undefined,
    @Res() reply: FastifyReply,
  ) {
    return reply
      .status(302)
      .header('Location', await this.begin(provider, safeNext(next)))
      .send();
  }

  private async begin(provider: string, next?: string, linkAccountId?: string): Promise<string> {
    if (provider === 'github' && this.external.availableProviders().includes('github'))
      return this.external.beginGithub(next, linkAccountId);
    if (provider.startsWith('org:')) {
      const { org, sso } = await this.organizations.ssoFor(provider.slice(4));
      if (sso.protocol !== 'oidc') throw new NotFoundError('OIDC configuration');
      return this.external.beginOidc(this.organizations.oidcSettings(org, sso), next);
    }
    const settings = this.external.consumerProviders().find((p) => p.id === provider);
    if (!settings) throw new NotFoundError('Identity provider');
    return this.external.beginOidc(settings, next, linkAccountId);
  }

  @Public()
  @ApiExcludeEndpoint()
  @Get('v1/auth/oidc/:provider/callback')
  async callbackGet(
    @Param('provider') provider: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
    @Meta() meta: RequestMeta,
  ) {
    return this.callback(
      provider,
      new URLSearchParams(request.url.split('?')[1] ?? ''),
      reply,
      meta,
    );
  }

  /** Apple (response_mode=form_post) delivers the authorization response as a form POST. */
  @Public()
  @ApiExcludeEndpoint()
  @Post('v1/auth/oidc/:provider/callback')
  async callbackPost(
    @Param('provider') provider: string,
    @Body() body: Record<string, string>,
    @Res() reply: FastifyReply,
    @Meta() meta: RequestMeta,
  ) {
    return this.callback(provider, new URLSearchParams(body), reply, meta);
  }

  /** Browser-facing flows end on the portal: failures become a portal page with an error code. */
  private async callback(
    provider: string,
    params: URLSearchParams,
    reply: FastifyReply,
    meta: RequestMeta,
  ) {
    try {
      return await this.handleCallback(provider, params, reply, meta);
    } catch (error) {
      return this.failToPortal(reply, error);
    }
  }

  private async handleCallback(
    provider: string,
    params: URLSearchParams,
    reply: FastifyReply,
    meta: RequestMeta,
  ) {
    if (params.get('error'))
      return this.redirectToPortal(reply, '/signin', { error: 'external_login_canceled' });
    let result: CompletedExternalLogin;
    let organizationDomain: string | undefined;
    let org;
    if (provider === 'github') {
      result = await this.external.completeGithub(params);
    } else if (provider.startsWith('org:')) {
      const found = await this.organizations.ssoFor(provider.slice(4));
      if (found.sso.protocol !== 'oidc') throw new NotFoundError('OIDC configuration');
      org = found.org;
      organizationDomain = org.domain;
      result = await this.external.completeOidc(
        this.organizations.oidcSettings(org, found.sso),
        params,
      );
    } else {
      const settings = this.external.consumerProviders().find((p) => p.id === provider);
      if (!settings) throw new NotFoundError('Identity provider');
      result = await this.external.completeOidc(settings, params);
    }
    const account = await this.external.resolveAccount(
      provider,
      result.claims,
      meta,
      result.linkAccountId,
      organizationDomain,
    );
    if (org) await this.organizations.recordSsoMember(org, account.id, meta);
    if (result.linkAccountId)
      return this.redirectToPortal(reply, '/security', { linked: provider });
    return this.finishLogin(reply, account.id, meta, result.next);
  }

  private async finishLogin(
    reply: FastifyReply,
    accountId: string,
    meta: RequestMeta,
    next?: string,
  ) {
    const account = await this.accounts.findById(accountId);
    const outcome = await this.auth.afterFirstFactor(account, ['fed'], meta, 'nexus-portal', next);
    if (outcome.kind === 'mfa') {
      return this.redirectToPortal(reply, '/signin/mfa', {
        challenge: outcome.challengeId,
        methods: outcome.methods.join(','),
        ...(next ? { next } : {}),
      });
    }
    this.cookies.set(reply, outcome.refreshToken);
    return reply
      .status(302)
      .header('Location', `${this.config.PORTAL_ORIGIN}${next ?? '/'}`)
      .send();
  }

  /**
   * Redirect flows end on a portal page even when something unexpected fails: the browser must
   * never be left on a raw JSON error inside a sign-in navigation. Unexpected errors are logged.
   */
  private failToPortal(reply: FastifyReply, error: unknown) {
    if (error instanceof DomainError) {
      this.logger.info({ code: error.code, detail: error.detail }, 'external sign-in rejected');
      return this.redirectToPortal(reply, '/signin', { error: error.code });
    }
    this.logger.error({ err: error }, 'external sign-in failed');
    return this.redirectToPortal(reply, '/signin', { error: 'internal_error' });
  }

  private redirectToPortal(reply: FastifyReply, path: string, params: Record<string, string>) {
    return reply
      .status(302)
      .header('Location', `${this.config.PORTAL_ORIGIN}${path}?${new URLSearchParams(params)}`)
      .send();
  }

  @Public()
  @Get('v1/auth/sso/discover')
  @RateLimit({ name: 'sso-discover', limit: 60, windowSeconds: 60 })
  @ApiZodResponse(200, discoverySchema, 'Organisation single sign-on for the e-mail domain')
  async discover(@Query('email') email: string | undefined) {
    const found = email ? await this.organizations.discover(email) : undefined;
    if (!found) return { sso: false };
    return {
      sso: true,
      organizationId: found.organizationId,
      name: found.name,
      protocol: found.protocol,
      startUrl: `${this.config.PUBLIC_ORIGIN}/v1/auth/sso/${found.organizationId}/start`,
    };
  }

  @Public()
  @Get('v1/auth/sso/:organizationId/start')
  async ssoStart(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Query('next') next: string | undefined,
    @Res() reply: FastifyReply,
  ) {
    const { sso } = await this.organizations.ssoFor(organizationId);
    const destination = safeNext(next);
    if (sso.protocol === 'oidc')
      return reply
        .status(302)
        .header('Location', await this.begin(`org:${organizationId}`, destination))
        .send();
    const relayState = randomToken(24);
    await this.valkey.set(
      `saml_relay:${relayState}`,
      JSON.stringify({ organizationId, next: destination }),
      'EX',
      600,
    );
    return reply
      .status(302)
      .header('Location', await this.organizations.samlLoginUrl(organizationId, relayState))
      .send();
  }

  @Public()
  @ApiExcludeEndpoint()
  @Post('v1/auth/saml/:organizationId/acs')
  @RateLimit({ name: 'saml-acs', limit: 60, windowSeconds: 60 })
  async samlAcs(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Body() body: Record<string, string>,
    @Res() reply: FastifyReply,
    @Meta() meta: RequestMeta,
  ) {
    const relay = body.RelayState
      ? await this.valkey.getdel(`saml_relay:${body.RelayState}`)
      : null;
    const relayState = relay
      ? (JSON.parse(relay) as { organizationId: string; next?: string })
      : undefined;
    try {
      const { org, claims } = await this.organizations.samlAssertion(
        organizationId,
        body.SAMLResponse ?? '',
      );
      const account = await this.external.resolveAccount(
        `saml:${org.id}`,
        claims,
        meta,
        undefined,
        org.domain,
      );
      await this.organizations.recordSsoMember(org, account.id, meta);
      return await this.finishLogin(
        reply,
        account.id,
        meta,
        relayState?.organizationId === organizationId ? relayState.next : undefined,
      );
    } catch (error) {
      return this.failToPortal(reply, error);
    }
  }

  @Public()
  @Get('v1/auth/saml/:organizationId/metadata')
  @Header('Content-Type', 'application/samlmetadata+xml')
  async samlMetadata(@Param('organizationId', new ParseUUIDPipe()) organizationId: string) {
    return this.organizations.samlMetadata(organizationId);
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Get('v1/me/identities')
  @ApiZodResponse(200, z.object({ items: z.array(identitySchema) }), 'Linked identity providers')
  async identities(@CurrentPrincipal() principal: Principal) {
    return { items: await this.external.listLinks(principal.accountId) };
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Post('v1/me/identities/:provider/link')
  @ApiZodResponse(201, z.object({ redirectUrl: z.url() }), 'Provider sign-in page')
  @ApiProblems(401, 404)
  async link(@CurrentPrincipal() principal: Principal, @Param('provider') provider: string) {
    return { redirectUrl: await this.begin(provider, undefined, principal.accountId) };
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Delete('v1/me/identities/:id')
  @HttpCode(204)
  @ApiProblems(401, 404, 409)
  async unlink(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const account = await this.accounts.findById(principal.accountId);
    await this.external.unlink(
      principal.accountId,
      id,
      account.passwordHash !== null,
      (await this.passkeys.count(account.id)) > 0,
    );
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Post('v1/organizations')
  @ApiZodBody(createOrganizationSchema)
  @ApiZodResponse(201, organizationSchema, 'Organisation created; publish the verification record')
  @ApiProblems(401, 409, 422)
  async createOrganization(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(createOrganizationSchema) body: z.infer<typeof createOrganizationSchema>,
  ) {
    return this.organizations.create(principal.accountId, body.name, body.domain);
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Get('v1/organizations')
  @ApiZodResponse(
    200,
    z.object({ items: z.array(organizationSchema) }),
    'Organisations of the account',
  )
  async listOrganizations(@CurrentPrincipal() principal: Principal) {
    return { items: await this.organizations.listForAccount(principal.accountId) };
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Get('v1/organizations/:id')
  @ApiZodResponse(200, organizationSchema, 'Organisation')
  @ApiProblems(401, 404)
  async getOrganization(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.organizations.get(principal.accountId, id);
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Post('v1/organizations/:id/verify-domain')
  @ApiZodResponse(201, organizationSchema, 'Domain verified')
  @ApiProblems(401, 403, 404, 422)
  async verifyDomain(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.organizations.verifyDomain(principal.accountId, id);
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Put('v1/organizations/:id/sso')
  @ApiZodBody(ssoConfigSchema)
  @ApiZodResponse(200, organizationSchema, 'Single sign-on configured')
  @ApiProblems(401, 403, 404, 422)
  async configureSso(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @ZodBody(ssoConfigSchema) body: z.infer<typeof ssoConfigSchema>,
  ) {
    return this.organizations.configureSso(principal.accountId, id, body);
  }
}
