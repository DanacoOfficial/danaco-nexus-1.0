// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-bff/src/client-address.ts
// Responsibility:   Implements client-address.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Hops of reverse proxies the BFF sits behind when the setting is absent: the gateway (Caddy) alone. */
export const DEFAULT_PROXY_HOPS = 1;

/**
 * Number of trusted reverse proxies in front of the application (`TRUSTED_PROXY_HOPS`, 0 to 5).
 * Each of them appends the address it saw to `x-forwarded-for`, so the client is the entry that many
 * places from the end; entries further left are written by the client and carry no trust.
 */
export function trustedProxyHops(environment: Record<string, string | undefined> = process.env): number {
  const raw = environment['TRUSTED_PROXY_HOPS'];
  if (raw === undefined || raw.trim() === '') return DEFAULT_PROXY_HOPS;
  const hops = Number(raw);
  if (!Number.isInteger(hops) || hops < 0 || hops > 5)
    throw new Error('TRUSTED_PROXY_HOPS must be an integer from 0 to 5');
  return hops;
}

/**
 * Address of the client as the outermost trusted proxy saw it. Without a trusted proxy (`hops` 0) or
 * without the header the address is unknown and callers share one bucket, which errs on the strict side.
 */
export function clientAddress(forwardedFor: string | null | undefined, hops: number): string {
  if (hops < 1 || !forwardedFor) return 'unknown';
  const entries = forwardedFor
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.length === 0) return 'unknown';
  // Fewer entries than proxies: the request did not pass through all of them, so only the last one is certain.
  return entries[Math.max(0, entries.length - hops)] ?? 'unknown';
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
