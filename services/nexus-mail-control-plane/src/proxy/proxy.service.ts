// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/proxy/proxy.service.ts
// Responsibility:   Implements proxy.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Injectable } from '@nestjs/common';
import { DomainProblem } from '../problem.js';
import { type AddressResolver, guardedGet as defaultGet } from './guarded-fetch.js';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_FEED_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const IMAGE_TYPES = /^image\/(png|gif|jpe?g|webp|avif|bmp|x-icon|vnd\.microsoft\.icon)$/i;
const FEED_TYPES = /^(text\/calendar|text\/plain|application\/octet-stream|application\/ics)$/i;

export interface ProxiedDocument {
  contentType: string;
  body: Buffer;
  cacheSeconds: number;
}

export interface ProxyOptions {
  resolve?: AddressResolver;
  /** The guarded request; tests replace it, because a local server is a private address. */
  get?: typeof defaultGet;
}

/**
 * Fetches remote content for the native clients (ADR-0077): images of messages after the person's consent and
 * calendars published on the web. The same limits as the webmail's own proxy: web addresses only, never a private
 * network (also after redirects), bounded size, only the expected kind of content.
 */
@Injectable()
export class ProxyService {
  constructor(private readonly options: ProxyOptions = {}) {}

  private async fetchChecked(
    target: string,
    kind: { accept: string; agent: string; maxBytes: number; types: RegExp; timeoutMs: number; label: string },
    normalize: (raw: string) => string = (raw) => raw,
  ): Promise<{ type: string; body: Buffer }> {
    let url: URL;
    try {
      url = new URL(normalize(target));
    } catch {
      throw new DomainProblem(400, 'invalid-address', 'Invalid address', `The ${kind.label} address is not valid.`);
    }
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password)
        throw new DomainProblem(400, 'invalid-address', 'Invalid address', `Unsupported ${kind.label} address.`);
      // Only the ports of the web: a service on another port of a public host is not something a message or a
      // calendar address should be able to reach (ADR-0077). An address without a port uses 80 or 443.
      if (url.port !== '' && url.port !== '80' && url.port !== '443')
        throw new DomainProblem(400, 'invalid-address', 'Invalid address', `The ${kind.label} address uses a port that is not allowed.`);
      const response = await (this.options.get ?? defaultGet)({
        url,
        accept: kind.accept,
        userAgent: kind.agent,
        maxBytes: kind.maxBytes,
        timeoutMs: kind.timeoutMs,
        ...(this.options.resolve ? { resolve: this.options.resolve } : {}),
      });
      if (!response)
        throw new DomainProblem(403, 'address-not-allowed', 'Address not allowed', `The ${kind.label} could not be fetched.`);
      const location = response.headers.location;
      if (response.status >= 300 && response.status < 400 && typeof location === 'string') {
        try {
          url = new URL(location, url);
        } catch {
          throw new DomainProblem(502, 'remote-unavailable', 'Remote content unavailable');
        }
        continue;
      }
      const type = (response.headers['content-type'] ?? '').split(';')[0]?.trim() ?? '';
      if (response.status < 200 || response.status >= 300 || !kind.types.test(type))
        throw new DomainProblem(502, 'remote-unavailable', 'Remote content unavailable');
      if (response.body === null)
        throw new DomainProblem(413, 'remote-too-large', 'Remote content too large');
      return { type, body: response.body };
    }
    throw new DomainProblem(508, 'too-many-redirects', 'Too many redirects');
  }

  async image(target: string): Promise<ProxiedDocument> {
    const { type, body } = await this.fetchChecked(target, {
      accept: 'image/*',
      agent: 'NexusMail-ImageProxy/1.0',
      maxBytes: MAX_IMAGE_BYTES,
      types: IMAGE_TYPES,
      timeoutMs: 10_000,
      label: 'image',
    });
    return { contentType: type, body, cacheSeconds: 86_400 };
  }

  async calendarFeed(target: string): Promise<ProxiedDocument> {
    const { body } = await this.fetchChecked(
      target,
      {
        accept: 'text/calendar, text/plain;q=0.5',
        agent: 'NexusMail-CalendarFeed/1.0',
        maxBytes: MAX_FEED_BYTES,
        types: FEED_TYPES,
        timeoutMs: 15_000,
        label: 'calendar',
      },
      (raw) => raw.replace(/^webcal:/i, 'https:'),
    );
    if (!/^\s*BEGIN:VCALENDAR/i.test(body.toString('utf8', 0, 256)))
      throw new DomainProblem(502, 'not-a-calendar', 'The address does not hold a calendar');
    return { contentType: 'text/calendar; charset=utf-8', body, cacheSeconds: 300 };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
