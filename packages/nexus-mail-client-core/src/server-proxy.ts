// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/server-proxy.ts
// Responsibility:   Implements server-proxy.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { SignedOutError } from './errors.js';

/** The server's go-between refused or could not reach the address (`status` is its answer). */
export class ProxyRefusedError extends Error {
  constructor(readonly status: number) {
    super(`The proxy answered HTTP ${String(status)}`);
    this.name = 'ProxyRefusedError';
  }
}

export interface ServerProxyEndpoint {
  /** Base of the routes, `…/v1/me/proxy` of the control plane (ADR-0077). */
  url: string;
  /** Nexus Home access token of the person; null when they have to sign in again. */
  token: () => Promise<string | null>;
  fetch?: typeof fetch;
}

export interface ProxiedImage {
  type: string;
  bytes: Uint8Array;
}

/**
 * Remote images and calendars published on the web, fetched for the person by the control plane instead of by the
 * device: the sender of a message or the owner of a calendar then sees the server, not the person's address, and the
 * server's checks (no private networks, size limits, image and calendar types only) apply.
 */
export class ServerProxy {
  constructor(private readonly endpoint: ServerProxyEndpoint) {}

  private async get(path: 'image' | 'calendar-feed', address: string): Promise<Response> {
    const token = await this.endpoint.token();
    if (!token) throw new SignedOutError();
    const run = this.endpoint.fetch ?? ((input, init) => fetch(input, init));
    const response = await run(
      `${this.endpoint.url.replace(/\/+$/, '')}/${path}?url=${encodeURIComponent(address)}`,
      { headers: { authorization: `Bearer ${token}` } },
    );
    if (response.status === 401) throw new SignedOutError();
    if (!response.ok) throw new ProxyRefusedError(response.status);
    return response;
  }

  async image(address: string): Promise<ProxiedImage> {
    const response = await this.get('image', address);
    return {
      type: response.headers.get('content-type')?.split(';')[0]?.trim() ?? 'application/octet-stream',
      bytes: new Uint8Array(await response.arrayBuffer()),
    };
  }

  async calendarFeed(address: string): Promise<string> {
    return (await this.get('calendar-feed', address)).text();
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
