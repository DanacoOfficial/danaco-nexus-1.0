// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/net-guard.ts
// Responsibility:   Implements net-guard.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { ConnectorError } from './types.js';

export type HostLookup = (host: string) => Promise<readonly string[]>;

export const systemLookup: HostLookup = async (host) =>
  (await lookup(host, { all: true, verbatim: true })).map((entry) => entry.address);

function ipv4Private(address: string): boolean {
  const [a = 0, b = 0] = address.split('.').map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

/** True for loopback, link-local, private, unique-local, multicast and unspecified addresses. */
export function isNonPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return ipv4Private(address);
  const lower = address.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  if (mapped?.[1]) return ipv4Private(mapped[1]);
  return (
    lower === '::' ||
    lower === '::1' ||
    lower.startsWith('fe8') ||
    lower.startsWith('fe9') ||
    lower.startsWith('fea') ||
    lower.startsWith('feb') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('ff')
  );
}

/**
 * Resolves a customer-supplied host and refuses it unless every address is public, so the service
 * cannot be pointed at the internal network. Returns the address to connect to.
 */
export async function resolvePublicHost(host: string, resolve: HostLookup = systemLookup): Promise<string> {
  const addresses = isIP(host) ? [host] : await resolve(host).catch(() => []);
  const first = addresses[0];
  if (first === undefined) throw new ConnectorError('unreachable', 'The server name does not resolve.');
  if (addresses.some(isNonPublicAddress)) {
    throw new ConnectorError('forbidden-host', 'The server name points to a non-public address.');
  }
  return first;
}

/** Refuses a URL that is not HTTPS or whose host is not public. */
export async function assertPublicHttpsUrl(url: string, resolve: HostLookup = systemLookup): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new ConnectorError('forbidden-host', 'The address is not a valid URL.');
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    throw new ConnectorError('forbidden-host', 'Only plain HTTPS addresses are accepted.');
  }
  await resolvePublicHost(parsed.hostname.replace(/^\[|\]$/g, ''), resolve);
  return parsed;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
