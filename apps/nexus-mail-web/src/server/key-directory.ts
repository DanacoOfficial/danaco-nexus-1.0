// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/key-directory.ts
// Responsibility:   Implements key-directory.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { isIP } from 'node:net';
import { isPrivateAddress, pinnedFetch, problem, readLimited, type Resolver, systemResolver } from './image-proxy';

/** The largest key file taken from a directory; a key with many signatures stays far below it. */
export const MAX_KEY_BYTES = 256 * 1024;

/** A key directory serves files under this path (Web Key Directory); nothing else is fetched. */
const WELL_KNOWN = '/.well-known/openpgpkey/';

/**
 * Fetches the key a Web Key Directory serves for an address, on behalf of the signed-in person. The page of the
 * webmail may not connect to other hosts (`connect-src 'self'`), so the server does it: https only, only the
 * well-known path of key directories, never an address inside a private network (also after redirects, which are
 * followed by hand and checked again), at most `MAX_KEY_BYTES`. The caller has checked the session.
 */
export async function proxyKeyDirectory(
  target: string | null,
  options: { fetch?: typeof fetch; resolve?: Resolver; maxRedirects?: number } = {},
): Promise<Response> {
  const fetchImpl = options.fetch ?? pinnedFetch;
  const resolve = options.resolve ?? systemResolver;
  let url: URL;
  try {
    url = new URL(target ?? '');
  } catch {
    return problem(400, 'Invalid key directory address');
  }
  for (let hop = 0; hop <= (options.maxRedirects ?? 2); hop += 1) {
    if (url.protocol !== 'https:' || url.username || url.password || !url.pathname.startsWith(WELL_KNOWN))
      return problem(400, 'Unsupported key directory address');
    const hostname = url.hostname.replace(/^\[|\]$/g, '');
    const addresses = isIP(hostname) ? [{ address: hostname }] : await resolve(hostname).catch(() => []);
    if (addresses.length === 0 || addresses.some((entry) => isPrivateAddress(entry.address)))
      return problem(403, 'Key directory address not allowed');
    const response = await fetchImpl(url, {
      redirect: 'manual',
      headers: { accept: 'application/octet-stream', 'user-agent': 'NexusMail-KeyDirectory/1.0' },
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    if (!response) return problem(502, 'Key directory unavailable');
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      try {
        url = new URL(location, url);
      } catch {
        return problem(502, 'Key directory unavailable');
      }
      continue;
    }
    // A directory without the key answers 404: the client takes it as "no key".
    if (!response.ok) return problem(response.status === 404 ? 404 : 502, 'No key');
    if (Number(response.headers.get('content-length') ?? '0') > MAX_KEY_BYTES) return problem(413, 'Key too large');
    const body = await readLimited(response, MAX_KEY_BYTES).catch(() => undefined);
    if (body === undefined) return problem(502, 'Key directory unavailable');
    if (body === null) return problem(413, 'Key too large');
    return new Response(body, {
      status: 200,
      headers: {
        'content-type': 'application/octet-stream',
        'cache-control': 'private, max-age=300',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'",
      },
    });
  }
  return problem(508, 'Too many redirects');
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
