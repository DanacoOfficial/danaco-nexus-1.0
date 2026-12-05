// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/image-proxy.ts
// Responsibility:   Implements image-proxy.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { LookupAddress } from 'node:dns';
import { lookup } from 'node:dns/promises';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { Agent, fetch as undiciFetch } from 'undici';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = /^image\/(png|gif|jpe?g|webp|avif|bmp|x-icon|vnd\.microsoft\.icon)$/i;

/** Networks a message may not make the server reach (SSRF): private, loopback, link-local, metadata. */
const PRIVATE = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  PRIVATE.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
  ['64:ff9b::', 96],
] as const) {
  PRIVATE.addSubnet(network, prefix, 'ipv6');
}

export function isPrivateAddress(address: string): boolean {
  // An IPv4-mapped IPv6 address reaches the embedded IPv4 host, so that host decides.
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
  if (mapped) return isPrivateAddress(mapped);
  const family = isIP(address);
  if (family === 0) return true;
  return PRIVATE.check(address, family === 4 ? 'ipv4' : 'ipv6');
}

export type Resolver = (hostname: string) => Promise<{ address: string }[]>;

export const systemResolver: Resolver = (hostname) => lookup(hostname, { all: true, verbatim: true });

type LookupCallback = (error: Error | null, address: string | LookupAddress[], family?: number) => void;

/**
 * The resolver of the socket itself: the connection goes only to an address checked here, so a DNS
 * answer that changes between the check in `proxyImage` and the connect (rebinding) cannot reach a
 * private network.
 */
export function guardedLookup(resolve: Resolver) {
  return (hostname: string, options: { all?: boolean }, callback: LookupCallback): void => {
    resolve(hostname).then(
      (entries) => {
        const allowed = entries.filter((entry) => !isPrivateAddress(entry.address));
        const first = allowed[0];
        if (!first || allowed.length !== entries.length) {
          callback(new Error('Image address not allowed'), '');
          return;
        }
        const records = allowed.map((entry) => ({ address: entry.address, family: isIP(entry.address) }));
        if (options.all) callback(null, records);
        else callback(null, first.address, isIP(first.address));
      },
      (error: unknown) => {
        callback(error instanceof Error ? error : new Error('lookup failed'), '');
      },
    );
  };
}

// Node declares `lookup` with overloads per `all`; the guarded function handles both forms.
const pinnedAgent = new Agent({
  connect: { lookup: guardedLookup(systemResolver) as unknown as LookupFunction },
});

export const pinnedFetch = ((input: URL, init: RequestInit) =>
  undiciFetch(input, { ...(init as object), dispatcher: pinnedAgent })) as unknown as typeof fetch;

/**
 * The body read up to `limit` bytes, or null past it. Without Content-Length (chunked) the size is
 * known only while reading, so the stream is cancelled at the limit instead of buffered whole.
 */
export async function readLimited(
  response: Response,
  limit: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!response.body) return new Uint8Array(await response.arrayBuffer());
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export function problem(status: number, title: string): Response {
  return Response.json(
    { type: 'about:blank', title, status },
    { status, headers: { 'content-type': 'application/problem+json' } },
  );
}

/**
 * Fetches a remote image for a message on the user's behalf (ADR-0020): no cookies, no Referer,
 * images only, bounded size, and never an address inside private networks — including after
 * redirects, which are followed manually and re-checked.
 */
export async function proxyImage(
  target: string | null,
  options: { fetch?: typeof fetch; resolve?: Resolver; maxRedirects?: number } = {},
): Promise<Response> {
  const fetchImpl = options.fetch ?? pinnedFetch;
  const resolve = options.resolve ?? systemResolver;
  let url: URL;
  try {
    url = new URL(target ?? '');
  } catch {
    return problem(400, 'Invalid image address');
  }
  for (let hop = 0; hop <= (options.maxRedirects ?? 3); hop += 1) {
    if (url.protocol !== 'https:' && url.protocol !== 'http:')
      return problem(400, 'Unsupported image address');
    if (url.username || url.password) return problem(400, 'Unsupported image address');
    const hostname = url.hostname.replace(/^\[|\]$/g, '');
    const addresses = isIP(hostname) ? [{ address: hostname }] : await resolve(hostname).catch(() => []);
    if (addresses.length === 0 || addresses.some((entry) => isPrivateAddress(entry.address))) {
      return problem(403, 'Image address not allowed');
    }
    const response = await fetchImpl(url, {
      redirect: 'manual',
      headers: { accept: 'image/*', 'user-agent': 'NexusMail-ImageProxy/1.0' },
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    if (!response) return problem(502, 'Image unavailable');
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    const type = response.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
    if (!response.ok || !ALLOWED_TYPES.test(type)) return problem(502, 'Image unavailable');
    const length = Number(response.headers.get('content-length') ?? '0');
    if (length > MAX_IMAGE_BYTES) return problem(413, 'Image too large');
    const body = await readLimited(response, MAX_IMAGE_BYTES).catch(() => undefined);
    if (body === undefined) return problem(502, 'Image unavailable');
    if (body === null) return problem(413, 'Image too large');
    return new Response(body, {
      status: 200,
      headers: {
        'content-type': type,
        'cache-control': 'private, max-age=86400',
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
