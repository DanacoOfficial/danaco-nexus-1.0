/** Refresh a cached service token this long before it expires. */
const MARGIN_MS = 30_000;

/**
 * Client-credentials token of Account Center for the Nexus Accounts admin API (`accounts:admin`),
 * cached in the process until shortly before it expires.
 */
export function serviceTokenSource(options: {
  issuer: string;
  clientId: string;
  clientSecret: string;
  fetch?: typeof fetch;
  now?: () => number;
}): () => Promise<string> {
  let cached: { token: string; expiresAt: number } | null = null;
  const now = options.now ?? Date.now;
  return async () => {
    if (cached && cached.expiresAt - MARGIN_MS > now()) return cached.token;
    const credentials = Buffer.from(
      `${encodeURIComponent(options.clientId)}:${encodeURIComponent(options.clientSecret)}`,
    ).toString('base64');
    const response = await (options.fetch ?? fetch)(`${options.issuer.replace(/\/+$/, '')}/token`, {
      method: 'POST',
      headers: { authorization: `Basic ${credentials}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        scope: 'accounts:admin',
        resource: 'urn:nexus:accounts',
      }).toString(),
    });
    if (!response.ok) throw new Error(`service token refused: HTTP ${response.status}`);
    const body = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
    if (typeof body.access_token !== 'string') throw new Error('service token response has no access token');
    const lifetime = typeof body.expires_in === 'number' ? body.expires_in : 300;
    cached = { token: body.access_token, expiresAt: now() + lifetime * 1000 };
    return cached.token;
  };
}
