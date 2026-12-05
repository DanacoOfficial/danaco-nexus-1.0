// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/proxy/guarded-fetch.ts
// Responsibility:   Implements guarded-fetch.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type IncomingHttpHeaders, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { isIP } from 'node:net';
import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import { isNonPublicAddress } from '@nexus-mail/mail-connectors';

/** Resolves a host name to its addresses; tests pass a double. */
export type AddressResolver = (host: string) => Promise<readonly string[]>;

export const systemAddresses: AddressResolver = (host) =>
  new Promise((resolve, reject) => {
    dnsLookup(host, { all: true, verbatim: true }, (error, entries: LookupAddress[]) => {
      if (error) reject(error);
      else resolve(entries.map((entry) => entry.address));
    });
  });

export interface GuardedResponse {
  status: number;
  headers: IncomingHttpHeaders;
  /** `null` when the body is longer than the limit. */
  body: Buffer | null;
}

export interface GuardedRequest {
  url: URL;
  accept: string;
  userAgent: string;
  maxBytes: number;
  timeoutMs: number;
  resolve?: AddressResolver;
}

/**
 * One GET to an address chosen by a message or a person: no cookies, no Referer, and the connection goes only to
 * an address checked here (`lookup` of the socket itself), so a DNS answer that changes between the check and the
 * connection cannot reach a private network. Redirects are not followed; the caller decides. `timeoutMs` bounds the
 * silence on the socket and, doubled, the whole exchange, so a server that sends a byte at a time cannot hold it.
 */
export async function guardedGet(options: GuardedRequest): Promise<GuardedResponse | null> {
  const { url } = options;
  const resolve = options.resolve ?? systemAddresses;
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(hostname) ? [hostname] : await resolve(hostname).catch(() => [] as string[]);
  if (addresses.length === 0 || addresses.some(isNonPublicAddress)) return null;
  const pinned = addresses[0] as string;
  const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise((resolveResponse) => {
    let settled = false;
    // Whole-answer limit: a server sending a byte at a time must not hold the request forever.
    const total = setTimeout(() => {
      request.destroy();
      finish(null);
    }, options.timeoutMs * 2);
    const finish = (value: GuardedResponse | null): void => {
      if (settled) return;
      settled = true;
      clearTimeout(total);
      resolveResponse(value);
    };
    const request = send(
      url,
      {
        method: 'GET',
        headers: { accept: options.accept, 'user-agent': options.userAgent },
        timeout: options.timeoutMs,
        // The socket connects to the address checked above, whatever the system resolver would answer now.
        lookup: ((_host: string, lookupOptions: { all?: boolean }, callback: (...args: unknown[]) => void) => {
          const family = isIP(pinned);
          if (lookupOptions.all) callback(null, [{ address: pinned, family }]);
          else callback(null, pinned, family);
        }) as never,
      },
      (response) => {
        const declared = Number(response.headers['content-length'] ?? '0');
        if (declared > options.maxBytes) {
          response.destroy();
          finish({ status: response.statusCode ?? 502, headers: response.headers, body: null });
          return;
        }
        const chunks: Buffer[] = [];
        let received = 0;
        response.on('data', (chunk: Buffer) => {
          received += chunk.length;
          if (received > options.maxBytes) {
            response.destroy();
            finish({ status: response.statusCode ?? 502, headers: response.headers, body: null });
            return;
          }
          chunks.push(chunk);
        });
        response.on('end', () => {
          finish({ status: response.statusCode ?? 502, headers: response.headers, body: Buffer.concat(chunks) });
        });
        response.on('error', () => {
          finish(null);
        });
        // A connection cut in the middle of the body must not pass for a complete answer.
        response.on('close', () => {
          if (!response.complete) finish(null);
        });
      },
    );
    request.on('timeout', () => {
      request.destroy();
      finish(null);
    });
    request.on('error', () => {
      finish(null);
    });
    request.end();
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
