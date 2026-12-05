// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/feed-proxy.ts
// Responsibility:   Implements feed-proxy.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { isIP } from 'node:net';
import {
  isPrivateAddress,
  pinnedFetch,
  problem,
  readLimited,
  type Resolver,
  systemResolver,
} from './image-proxy';

export const MAX_FEED_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = /^(text\/calendar|text\/plain|application\/octet-stream|application\/ics)$/i;

/**
 * Reads a calendar published on the web for a signed-in person (subscriptions): the same guard as
 * remote images — no cookies, never an address inside private networks (also after redirects),
 * bounded size — and only text that is an iCalendar document is passed on.
 */
export async function proxyFeed(
  target: string | null,
  options: { fetch?: typeof fetch; resolve?: Resolver; maxRedirects?: number } = {},
): Promise<Response> {
  const fetchImpl = options.fetch ?? pinnedFetch;
  const resolve = options.resolve ?? systemResolver;
  let url: URL;
  try {
    url = new URL((target ?? '').replace(/^webcal:/i, 'https:'));
  } catch {
    return problem(400, 'Invalid calendar address');
  }
  for (let hop = 0; hop <= (options.maxRedirects ?? 3); hop += 1) {
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password)
      return problem(400, 'Unsupported calendar address');
    const hostname = url.hostname.replace(/^\[|\]$/g, '');
    const addresses = isIP(hostname) ? [{ address: hostname }] : await resolve(hostname).catch(() => []);
    if (addresses.length === 0 || addresses.some((entry) => isPrivateAddress(entry.address)))
      return problem(403, 'Calendar address not allowed');
    const response = await fetchImpl(url, {
      redirect: 'manual',
      headers: { accept: 'text/calendar, text/plain;q=0.5', 'user-agent': 'NexusMail-CalendarFeed/1.0' },
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    if (!response) return problem(502, 'Calendar unavailable');
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    const type = response.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
    if (!response.ok || !ALLOWED_TYPES.test(type)) return problem(502, 'Calendar unavailable');
    if (Number(response.headers.get('content-length') ?? '0') > MAX_FEED_BYTES)
      return problem(413, 'Calendar too large');
    const body = await readLimited(response, MAX_FEED_BYTES).catch(() => undefined);
    if (body === undefined) return problem(502, 'Calendar unavailable');
    if (body === null) return problem(413, 'Calendar too large');
    const text = new TextDecoder('utf-8').decode(body);
    if (!/^\s*BEGIN:VCALENDAR/i.test(text)) return problem(502, 'Not a calendar');
    return new Response(text, {
      status: 200,
      headers: {
        'content-type': 'text/calendar; charset=utf-8',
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
