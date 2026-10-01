import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictError,
  DomainError,
  NotFoundError,
  randomToken,
  UnauthorizedError,
} from '@nexus/service-kit';
import { and, eq } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import * as oidc from 'openid-client';
import { AccountsService } from '../accounts/accounts.service.js';
import { AuditService } from '../audit/audit.service.js';
import { uuidv7 } from '../common/ids.js';
import type { RequestMeta } from '../common/request-meta.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { externalIdentities } from '../database/schema.js';
import { VALKEY } from '../tokens/tokens.service.js';

export interface ExternalClaims {
  subject: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

export interface OidcProviderSettings {
  id: string;
  issuer: string;
  clientId: string;
  clientSecret: string;
  scope: string;
  /** Apple returns the code as a form POST when name/email are requested. */
  formPost?: boolean;
}

interface PendingLogin {
  provider: string;
  verifier: string;
  nonce: string;
  next?: string | undefined;
  /** Set when a signed-in user links a provider from account settings. */
  linkAccountId?: string | undefined;
}

export interface CompletedExternalLogin {
  claims: ExternalClaims;
  next?: string | undefined;
  linkAccountId?: string | undefined;
}

const STATE_TTL_SECONDS = 600;

/** Sign-in with external identity providers: OIDC (Google, Microsoft, Apple, organisations) and GitHub OAuth 2.0. */
@Injectable()
export class ExternalIdentityService {
  private readonly configurations = new Map<string, Promise<oidc.Configuration>>();

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(VALKEY) private readonly valkey: Redis,
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    private readonly accounts: AccountsService,
    private readonly audit: AuditService,
  ) {}

  /** Consumer providers with credentials configured (the rest are listed in BLOCKERS.md). */
  consumerProviders(): OidcProviderSettings[] {
    const c = this.config;
    const list: (OidcProviderSettings | undefined)[] = [
      c.OIDC_GOOGLE_CLIENT_ID && c.OIDC_GOOGLE_CLIENT_SECRET
        ? {
            id: 'google',
            issuer: c.OIDC_GOOGLE_ISSUER,
            clientId: c.OIDC_GOOGLE_CLIENT_ID,
            clientSecret: c.OIDC_GOOGLE_CLIENT_SECRET,
            scope: 'openid email profile',
          }
        : undefined,
      c.OIDC_MICROSOFT_CLIENT_ID && c.OIDC_MICROSOFT_CLIENT_SECRET
        ? {
            id: 'microsoft',
            issuer: c.OIDC_MICROSOFT_ISSUER,
            clientId: c.OIDC_MICROSOFT_CLIENT_ID,
            clientSecret: c.OIDC_MICROSOFT_CLIENT_SECRET,
            scope: 'openid email profile',
          }
        : undefined,
      c.OIDC_APPLE_CLIENT_ID && c.OIDC_APPLE_CLIENT_SECRET
        ? {
            id: 'apple',
            issuer: c.OIDC_APPLE_ISSUER,
            clientId: c.OIDC_APPLE_CLIENT_ID,
            clientSecret: c.OIDC_APPLE_CLIENT_SECRET,
            scope: 'openid email name',
            formPost: true,
          }
        : undefined,
    ];
    return list.filter((p): p is OidcProviderSettings => p !== undefined);
  }

  availableProviders(): string[] {
    const ids = this.consumerProviders().map((p) => p.id);
    if (this.config.OAUTH_GITHUB_CLIENT_ID && this.config.OAUTH_GITHUB_CLIENT_SECRET)
      ids.push('github');
    return ids;
  }

  callbackUrl(provider: string): string {
    return `${this.config.PUBLIC_ORIGIN}/v1/auth/oidc/${encodeURIComponent(provider)}/callback`;
  }

  private configuration(settings: OidcProviderSettings): Promise<oidc.Configuration> {
    const key = `${settings.id}|${settings.issuer}|${settings.clientId}`;
    let configuration = this.configurations.get(key);
    if (!configuration) {
      // Plain-HTTP identity providers are only accepted by test deployments.
      const options =
        this.config.NODE_ENV === 'test' ? { execute: [oidc.allowInsecureRequests] } : undefined;
      configuration = oidc.discovery(
        new URL(settings.issuer),
        settings.clientId,
        { client_secret: settings.clientSecret },
        oidc.ClientSecretPost(settings.clientSecret),
        options,
      );
      configuration.catch(() => this.configurations.delete(key));
      this.configurations.set(key, configuration);
    }
    return configuration;
  }

  async beginOidc(
    settings: OidcProviderSettings,
    next?: string,
    linkAccountId?: string,
  ): Promise<string> {
    const configuration = await this.configuration(settings);
    const verifier = oidc.randomPKCECodeVerifier();
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    await this.savePending(state, { provider: settings.id, verifier, nonce, next, linkAccountId });
    const url = oidc.buildAuthorizationUrl(configuration, {
      redirect_uri: this.callbackUrl(settings.id),
      scope: settings.scope,
      state,
      nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: 'S256',
      ...(settings.formPost ? { response_mode: 'form_post' } : {}),
    });
    return url.toString();
  }

  async completeOidc(
    settings: OidcProviderSettings,
    callbackParams: URLSearchParams,
  ): Promise<CompletedExternalLogin> {
    const state = callbackParams.get('state') ?? '';
    const pending = await this.takePending(state, settings.id);
    const configuration = await this.configuration(settings);
    const callback = new URL(this.callbackUrl(settings.id));
    callback.search = callbackParams.toString();
    let tokens;
    try {
      tokens = await oidc.authorizationCodeGrant(configuration, callback, {
        pkceCodeVerifier: pending.verifier,
        expectedState: state,
        expectedNonce: pending.nonce,
        idTokenExpected: true,
      });
    } catch (error) {
      throw new UnauthorizedError('external_login_failed', (error as Error).message);
    }
    const claims = tokens.claims()!;
    const email = typeof claims.email === 'string' ? claims.email.toLowerCase() : undefined;
    if (!email)
      throw new UnauthorizedError(
        'external_login_failed',
        'The provider did not share an e-mail address',
      );
    const verified = claims.email_verified === true || claims.email_verified === 'true';
    const name =
      typeof claims.name === 'string' && claims.name ? claims.name : email.split('@')[0]!;
    return {
      claims: { subject: String(claims.sub), email, emailVerified: verified, name },
      next: pending.next,
      linkAccountId: pending.linkAccountId,
    };
  }

  async beginGithub(next?: string, linkAccountId?: string): Promise<string> {
    const state = randomToken(24);
    await this.savePending(state, {
      provider: 'github',
      verifier: '',
      nonce: '',
      next,
      linkAccountId,
    });
    const url = new URL('/login/oauth/authorize', this.config.GITHUB_OAUTH_BASE);
    url.search = new URLSearchParams({
      client_id: this.config.OAUTH_GITHUB_CLIENT_ID!,
      redirect_uri: this.callbackUrl('github'),
      scope: 'read:user user:email',
      state,
      allow_signup: 'false',
    }).toString();
    return url.toString();
  }

  /** GitHub is OAuth 2.0 without OpenID Connect: the identity comes from the REST API. */
  async completeGithub(params: URLSearchParams): Promise<CompletedExternalLogin> {
    const pending = await this.takePending(params.get('state') ?? '', 'github');
    const tokenResponse = await fetch(
      new URL('/login/oauth/access_token', this.config.GITHUB_OAUTH_BASE),
      {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: this.config.OAUTH_GITHUB_CLIENT_ID!,
          client_secret: this.config.OAUTH_GITHUB_CLIENT_SECRET!,
          code: params.get('code') ?? '',
          redirect_uri: this.callbackUrl('github'),
        }),
      },
    );
    const token = (await tokenResponse.json()) as { access_token?: string; error?: string };
    if (!token.access_token)
      throw new UnauthorizedError(
        'external_login_failed',
        token.error ?? 'GitHub did not return an access token',
      );
    const headers = {
      authorization: `Bearer ${token.access_token}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'Nexus-Account',
    };
    const [userResponse, emailsResponse] = await Promise.all([
      fetch(new URL('/user', this.config.GITHUB_API_BASE), { headers }),
      fetch(new URL('/user/emails', this.config.GITHUB_API_BASE), { headers }),
    ]);
    if (!userResponse.ok || !emailsResponse.ok)
      throw new UnauthorizedError('external_login_failed', 'GitHub profile unavailable');
    const user = (await userResponse.json()) as { id: number; login: string; name?: string | null };
    const emails = (await emailsResponse.json()) as {
      email: string;
      primary: boolean;
      verified: boolean;
    }[];
    const primary = emails.find((e) => e.primary && e.verified);
    if (!primary)
      throw new UnauthorizedError(
        'external_login_failed',
        'GitHub account has no verified primary e-mail',
      );
    return {
      claims: {
        subject: String(user.id),
        email: primary.email.toLowerCase(),
        emailVerified: true,
        name: user.name || user.login,
      },
      next: pending.next,
      linkAccountId: pending.linkAccountId,
    };
  }

  private async savePending(state: string, pending: PendingLogin): Promise<void> {
    await this.valkey.set(
      `external_login:${state}`,
      JSON.stringify(pending),
      'EX',
      STATE_TTL_SECONDS,
    );
  }

  private async takePending(state: string, provider: string): Promise<PendingLogin> {
    const raw = state ? await this.valkey.getdel(`external_login:${state}`) : null;
    const pending = raw ? (JSON.parse(raw) as PendingLogin) : undefined;
    if (!pending || pending.provider !== provider)
      throw new UnauthorizedError('external_login_state', 'Sign-in session expired; start again');
    return pending;
  }

  /**
   * Resolves the Nexus account for an external identity. Existing links sign in; a verified
   * e-mail with no account creates one. An existing account with the same e-mail is never linked
   * automatically (takeover risk): the owner links the provider from account settings instead.
   */
  async resolveAccount(
    provider: string,
    claims: ExternalClaims,
    meta: RequestMeta,
    linkToAccountId?: string,
    organizationDomain?: string,
  ) {
    // An organisation IdP may only speak for its own verified domain.
    if (organizationDomain && !claims.email.endsWith(`@${organizationDomain}`)) {
      throw new UnauthorizedError(
        'sso_domain_mismatch',
        'The identity provider asserted an address outside the organisation domain',
      );
    }
    const [link] = await this.db
      .select()
      .from(externalIdentities)
      .where(
        and(
          eq(externalIdentities.provider, provider),
          eq(externalIdentities.subject, claims.subject),
        ),
      );
    if (link) {
      if (linkToAccountId && link.accountId !== linkToAccountId)
        throw new ConflictError(
          'identity_linked_elsewhere',
          'This identity belongs to another Nexus account',
        );
      return this.accounts.findById(link.accountId);
    }
    if (linkToAccountId) {
      await this.link(linkToAccountId, provider, claims, meta);
      return this.accounts.findById(linkToAccountId);
    }
    if (!claims.emailVerified)
      throw new UnauthorizedError(
        'external_email_unverified',
        'The provider did not confirm your e-mail address',
      );
    const existing = await this.accounts.findByEmail(claims.email);
    if (existing && organizationDomain) {
      // The organisation proved control of the domain, so it controls these mailboxes too.
      await this.link(existing.id, provider, claims, meta);
      return existing;
    }
    if (existing)
      throw new DomainError(
        'account_exists_link_required',
        409,
        'Account already exists',
        'Sign in with your password and link this provider in account settings',
      );
    const account = await this.accounts.createExternal(
      { email: claims.email, displayName: claims.name, locale: 'en' },
      meta,
      provider,
    );
    await this.link(account.id, provider, claims, meta);
    return account;
  }

  /**
   * Account for an identity of the provider that owns Nexus One accounts (Danaco Nexus, ADR-0041).
   * The Nexus `sub` is the identity, so an unconfirmed address (allowed by Nexus) still gets an
   * account; only linking an existing Nexus One account by e-mail needs a confirmed address.
   */
  async resolveOwnerAccount(provider: string, claims: ExternalClaims, meta: RequestMeta) {
    const [link] = await this.db
      .select()
      .from(externalIdentities)
      .where(
        and(
          eq(externalIdentities.provider, provider),
          eq(externalIdentities.subject, claims.subject),
        ),
      );
    if (link) return this.accounts.findById(link.accountId);
    const existing = await this.accounts.findByEmail(claims.email);
    if (existing && !claims.emailVerified)
      throw new UnauthorizedError(
        'external_email_unverified',
        'Confirm your e-mail address in Danaco Nexus to use this Nexus One account',
      );
    const account =
      existing ??
      (await this.accounts.createExternal(
        { email: claims.email, displayName: claims.name, locale: 'en' },
        meta,
        provider,
      ));
    await this.link(account.id, provider, claims, meta);
    return account;
  }

  private async link(
    accountId: string,
    provider: string,
    claims: ExternalClaims,
    meta: RequestMeta,
  ): Promise<void> {
    await this.db
      .insert(externalIdentities)
      .values({ id: uuidv7(), accountId, provider, subject: claims.subject, email: claims.email });
    await this.audit.record('external_identity_linked', accountId, meta, { provider });
  }

  async listLinks(accountId: string) {
    const rows = await this.db
      .select()
      .from(externalIdentities)
      .where(eq(externalIdentities.accountId, accountId));
    return rows.map((r) => ({
      id: r.id,
      provider: r.provider,
      email: r.email,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async unlink(
    accountId: string,
    id: string,
    hasPassword: boolean,
    hasPasskeys: boolean,
  ): Promise<void> {
    const links = await this.listLinks(accountId);
    if (!links.some((l) => l.id === id)) throw new NotFoundError('Linked identity');
    if (!hasPassword && !hasPasskeys && links.length === 1)
      throw new ConflictError(
        'last_sign_in_method',
        'Add a password or passkey before removing the last sign-in method',
      );
    await this.db
      .delete(externalIdentities)
      .where(and(eq(externalIdentities.id, id), eq(externalIdentities.accountId, accountId)));
  }
}
