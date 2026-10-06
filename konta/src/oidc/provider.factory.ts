import { randomBytes } from 'node:crypto';
import type { Kysely } from 'kysely';
import Provider, {
  type Account,
  type AccountClaims,
  type Configuration,
  errors,
  type KoaContextWithOIDC,
} from 'oidc-provider';
import type { AppConfig } from '../config/config.js';
import { issuerUrl } from '../config/config.js';
import type { Database, User } from '../database/schema.js';
import { localeFromHeader, logoutView, signedOutView, type ViewLocale } from '../interaction/views.js';
import type { KeySet } from './signing-keys.service.js';
import { adapterFactory } from './postgres-adapter.js';

/**
 * Resource servers of the ecosystem (RFC 8707 resource indicators). Each gets JWT access tokens with its
 * own audience and the scopes it understands; the mail server audience matches Stalwart's
 * `requireAudience` and its scope matches `requireScopes`.
 */
export interface ResourceServer {
  indicator: string;
  audience: string;
  scopes: string[];
}

export function resourceServers(config: AppConfig): ResourceServer[] {
  return [
    { indicator: 'urn:nexus:mail', audience: config.MAIL_AUDIENCE, scopes: ['mail'] },
    { indicator: 'urn:nexus:accounts', audience: 'nexus-accounts', scopes: ['account', 'accounts:admin'] },
    {
      indicator: 'urn:nexus:control-plane',
      audience: 'nexus-mail-control',
      scopes: ['mailboxes', 'mail:admin'],
    },
    { indicator: 'urn:nexus:assistant', audience: 'nexus-mail-assistant', scopes: ['assistant'] },
    // The administration portal decides with its own role matrix (ADR-0025); the scope only admits the caller.
    { indicator: 'urn:nexus:admin', audience: 'nexus-mail-admin', scopes: ['portal'] },
  ];
}

/** Renders a provider-owned page with the sign-in pages' CSP (nonce scripts and styles only). */
function renderProviderPage(
  ctx: KoaContextWithOIDC,
  build: (locale: ViewLocale, nonce: string) => string,
): void {
  const nonce = randomBytes(16).toString('base64');
  // The confirmation form ends in a redirect to the application, which form-action must allow.
  const requested = ctx.oidc.params?.['post_logout_redirect_uri'];
  const target = typeof requested === 'string' ? URL.parse(requested) : null;
  const formAction = target ? `'self' ${target.origin}` : `'self'`;
  ctx.set(
    'Content-Security-Policy',
    `default-src 'none'; style-src 'nonce-${nonce}'; form-action ${formAction}; frame-ancestors 'none'; base-uri 'none'`,
  );
  ctx.set('Cache-Control', 'no-store');
  ctx.type = 'html';
  ctx.body = build(localeFromHeader(ctx.get('accept-language')), nonce);
}

export const OIDC_SCOPES = ['openid', 'email', 'profile', 'offline_access'];
/** Scopes that only users holding the `admin` role may be granted. */
export const ADMIN_SCOPES = new Set(['accounts:admin', 'mail:admin']);

export function grantableScopes(server: ResourceServer, roles: readonly string[]): string[] {
  return server.scopes.filter((scope) => !ADMIN_SCOPES.has(scope) || roles.includes('admin'));
}

export interface ProviderDependencies {
  config: AppConfig;
  db: Kysely<Database>;
  keys: KeySet;
  findUser: (id: string) => Promise<User | undefined>;
  isFirstPartyClient: (clientId: string) => Promise<boolean>;
}

function claimsOf(user: User): AccountClaims {
  return {
    sub: user.id,
    email: user.email,
    email_verified: user.email_verified_at !== null,
    name: user.display_name,
    locale: user.locale,
    zoneinfo: user.time_zone,
  };
}

export function createProvider(dependencies: ProviderDependencies): Provider {
  const { config, db, keys, findUser, isFirstPartyClient } = dependencies;
  const servers = resourceServers(config);
  const accessTokenTtl = config.ACCESS_TOKEN_TTL_SECONDS;

  const configuration: Configuration = {
    adapter: adapterFactory(db),
    jwks: { keys: keys.privateKeys },
    cookies: {
      keys: config.COOKIE_KEYS,
      long: {
        signed: true,
        httpOnly: true,
        sameSite: 'lax',
        secure: config.PUBLIC_URL.startsWith('https://'),
      },
      short: {
        signed: true,
        httpOnly: true,
        sameSite: 'lax',
        secure: config.PUBLIC_URL.startsWith('https://'),
      },
    },
    claims: {
      openid: ['sub'],
      email: ['email', 'email_verified'],
      profile: ['name', 'locale', 'zoneinfo'],
    },
    // Resource scopes (mail, account...) belong to resource servers, not to the OIDC scope list.
    scopes: OIDC_SCOPES,
    responseTypes: ['code'],
    pkce: { required: () => true },
    extraClientMetadata: { properties: ['urn:nexus:first_party', 'urn:nexus:resource_scopes'] },
    clientDefaults: {
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      id_token_signed_response_alg: 'ES256',
    },
    enabledJWA: {
      idTokenSigningAlgValues: ['ES256'],
      requestObjectSigningAlgValues: ['ES256', 'EdDSA'],
      clientAuthSigningAlgValues: ['ES256', 'EdDSA'],
    },
    features: {
      devInteractions: { enabled: false },
      clientCredentials: { enabled: true },
      introspection: { enabled: true },
      revocation: { enabled: true },
      userinfo: { enabled: true },
      rpInitiatedLogout: {
        enabled: true,
        // Branded, localized pages under the same CSP as the sign-in pages instead of the defaults.
        logoutSource: (ctx, form) => {
          renderProviderPage(ctx, (locale, nonce) => logoutView(locale, nonce, form));
        },
        postLogoutSuccessSource: (ctx) => {
          renderProviderPage(ctx, signedOutView);
        },
      },
      resourceIndicators: {
        enabled: true,
        defaultResource: () => undefined,
        useGrantedResource: () => true,
        getResourceServerInfo: (_ctx, indicator, client) => {
          const server = servers.find((candidate) => candidate.indicator === indicator);
          if (!server) throw new errors.InvalidTarget();
          const allowed = (client as { 'urn:nexus:resource_scopes'?: string[] })['urn:nexus:resource_scopes'];
          const scopes = allowed ? server.scopes.filter((scope) => allowed.includes(scope)) : server.scopes;
          if (scopes.length === 0) throw new errors.InvalidTarget();
          return {
            scope: scopes.join(' '),
            audience: server.audience,
            accessTokenTTL: accessTokenTtl,
            accessTokenFormat: 'jwt',
            jwt: { sign: { alg: 'ES256' } },
          };
        },
      },
    },
    /** Stalwart maps the token to a mailbox by the `email` claim, so JWT access tokens carry it. */
    extraTokenClaims: async (_ctx, token) => {
      if (!('accountId' in token) || typeof token.accountId !== 'string') return undefined;
      const user = await findUser(token.accountId);
      if (!user) return undefined;
      const sessionUid =
        'sessionUid' in token && typeof token.sessionUid === 'string' ? token.sessionUid : undefined;
      // Tokens for the mail server carry the mailbox address (ADR-0022), others the contact address.
      const server = (token as { resourceServer?: { audience?: string } }).resourceServer;
      const forMail = server?.audience === config.MAIL_AUDIENCE;
      const email = forMail && user.mail_address ? user.mail_address : user.email;
      // The control plane applies a lower mailbox limit to young accounts (F6).
      const forControlPlane = server?.audience === 'nexus-mail-control';
      return {
        email,
        name: user.display_name,
        ...(sessionUid ? { sid: sessionUid } : {}),
        ...(forControlPlane ? { account_created_at: Math.floor(user.created_at.getTime() / 1000) } : {}),
      };
    },
    findAccount: async (_ctx, id): Promise<Account | undefined> => {
      const user = await findUser(id);
      if (!user || user.status === 'disabled' || user.status === 'pending') return undefined;
      return { accountId: user.id, claims: () => claimsOf(user) };
    },
    /** First-party applications of the ecosystem receive the requested scopes without a consent screen. */
    loadExistingGrant: async (ctx: KoaContextWithOIDC) => {
      const client = ctx.oidc.client;
      const session = ctx.oidc.session;
      if (!client || !session?.accountId) return undefined;
      const grantId = ctx.oidc.result?.consent?.grantId ?? session.grantIdFor(client.clientId);
      if (grantId) return ctx.oidc.provider.Grant.find(grantId);
      if (!(await isFirstPartyClient(client.clientId))) return undefined;
      const user = await findUser(session.accountId);
      if (!user) return undefined;
      const grant = new ctx.oidc.provider.Grant({ clientId: client.clientId, accountId: session.accountId });
      grant.addOIDCScope(OIDC_SCOPES.join(' '));
      grant.addOIDCClaims(['email', 'email_verified', 'name', 'locale', 'zoneinfo']);
      for (const server of servers) {
        const scopes = grantableScopes(server, user.roles);
        if (scopes.length > 0) grant.addResourceScope(server.indicator, scopes.join(' '));
      }
      await grant.save();
      return grant;
    },
    interactions: { url: (_ctx, interaction) => `/interaction/${interaction.uid}` },
    rotateRefreshToken: true,
    /**
     * OIDC drops `offline_access` without `prompt=consent`; first-party applications get refresh tokens
     * anyway. They are rotated on every use and, without `offline_access`, end with the sign-in session.
     */
    issueRefreshToken: async (_ctx, client, code) =>
      client.grantTypeAllowed('refresh_token') &&
      (code.scopes.has('offline_access') || (await isFirstPartyClient(client.clientId))),
    ttl: {
      AccessToken: accessTokenTtl,
      AuthorizationCode: 60,
      ClientCredentials: accessTokenTtl,
      IdToken: 3600,
      Interaction: 3600,
      Grant: config.REFRESH_TOKEN_TTL_DAYS * 86_400,
      RefreshToken: config.REFRESH_TOKEN_TTL_DAYS * 86_400,
      Session: config.SESSION_TTL_DAYS * 86_400,
    },
    renderError: (ctx, output) => {
      ctx.type = 'application/problem+json';
      ctx.body = {
        type: `https://docs.danaco-nexus.pl/problems/${output.error}`,
        title: output.error_description ?? output.error,
        status: ctx.status,
        code: output.error,
      };
    },
  };
  const provider = new Provider(issuerUrl(config), configuration);
  provider.proxy = true;
  return provider;
}
