import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AccountsService } from '../../src/accounts/accounts.service';
import type { AuditService } from '../../src/audit/audit.service';
import type { AccountConfig } from '../../src/config';
import type { Database } from '../../src/database/db';
import { ExternalIdentityService } from '../../src/identity/external-identity.service';

/** In-memory stand-in for the two Valkey commands the pending-login store uses. */
class MemoryValkey {
  store = new Map<string, string>();
  async set(key: string, value: string) {
    this.store.set(key, value);
    return 'OK';
  }
  async getdel(key: string) {
    const value = this.store.get(key) ?? null;
    this.store.delete(key);
    return value;
  }
}

function service(config: Partial<AccountConfig> = {}) {
  const valkey = new MemoryValkey();
  const full = {
    NODE_ENV: 'test',
    PUBLIC_ORIGIN: 'https://account.test',
    GITHUB_OAUTH_BASE: 'https://github.test',
    GITHUB_API_BASE: 'https://api.github.test',
    OIDC_GOOGLE_ISSUER: 'https://google.test',
    OIDC_MICROSOFT_ISSUER: 'https://microsoft.test',
    OIDC_APPLE_ISSUER: 'https://apple.test',
    ...config,
  } as AccountConfig;
  return {
    valkey,
    identities: new ExternalIdentityService(
      {} as Database,
      valkey as never,
      full,
      {} as AccountsService,
      {} as AuditService,
    ),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('ExternalIdentityService', () => {
  it('offers only providers with both client id and secret', () => {
    expect(service().identities.availableProviders()).toEqual([]);
    const all = service({
      OIDC_GOOGLE_CLIENT_ID: 'g',
      OIDC_GOOGLE_CLIENT_SECRET: 'gs',
      OIDC_MICROSOFT_CLIENT_ID: 'm',
      OIDC_MICROSOFT_CLIENT_SECRET: 'ms',
      OIDC_APPLE_CLIENT_ID: 'a',
      OIDC_APPLE_CLIENT_SECRET: 'as',
      OAUTH_GITHUB_CLIENT_ID: 'h',
    });
    expect(all.identities.availableProviders()).toEqual(['google', 'microsoft', 'apple']);
    expect(all.identities.consumerProviders().find((p) => p.id === 'apple')).toMatchObject({
      formPost: true,
      scope: 'openid email name',
    });
  });

  it('rejects callbacks without a pending state', async () => {
    const { identities } = service();
    const settings = {
      id: 'google',
      issuer: 'https://google.test',
      clientId: 'g',
      clientSecret: 's',
      scope: 'openid',
    };
    await expect(identities.completeOidc(settings, new URLSearchParams())).rejects.toMatchObject({
      code: 'external_login_state',
    });
    await expect(identities.completeGithub(new URLSearchParams())).rejects.toMatchObject({
      code: 'external_login_state',
    });
  });

  it('reports a GitHub token response without a token or error code', async () => {
    const { identities, valkey } = service({
      OAUTH_GITHUB_CLIENT_ID: 'h',
      OAUTH_GITHUB_CLIENT_SECRET: 'hs',
    });
    const authorize = new URL(await identities.beginGithub());
    expect(valkey.store.size).toBe(1);
    const sent: URLSearchParams[] = [];
    vi.stubGlobal('fetch', async (_url: URL, init: RequestInit) => {
      sent.push(new URLSearchParams(String(init.body)));
      return Response.json({});
    });
    await expect(
      identities.completeGithub(
        new URLSearchParams({ state: authorize.searchParams.get('state')! }),
      ),
    ).rejects.toMatchObject({
      code: 'external_login_failed',
      detail: 'GitHub did not return an access token',
    });
    expect(sent[0]!.get('code')).toBe('');
  });

  it('refuses plain-HTTP discovery outside test deployments', async () => {
    const { identities } = service({ NODE_ENV: 'production' });
    const settings = {
      id: 'corp',
      issuer: 'http://127.0.0.1:9/',
      clientId: 'c',
      clientSecret: 's',
      scope: 'openid',
    };
    await expect(identities.beginOidc(settings)).rejects.toThrow();
  });
});
