// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/rate-limit/request-limiter.ts
// Responsibility:   Implements request-limiter.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { DomainProblem } from '../problem.js';
import { CLOCK, type Clock } from '../tokens.js';

/** A fixed window: `points` requests of one key in `windowSeconds`. */
export interface RateRule {
  name: string;
  points: number;
  windowSeconds: number;
}

/**
 * Limits of the routes that need no service token. People's calls (`/v1/me`) are counted per verified
 * person, because the web applications call the control plane from their own address; the failures of
 * unverifiable tokens and the public documents are counted per client address.
 */
export const RATE_RULES = {
  person: { name: 'person', points: 600, windowSeconds: 60 },
  mailToken: { name: 'mail-token', points: 30, windowSeconds: 60 },
  bookingToken: { name: 'booking-token', points: 120, windowSeconds: 60 },
  homeService: { name: 'home-service', points: 600, windowSeconds: 60 },
  badToken: { name: 'bad-token', points: 60, windowSeconds: 60 },
  mailTokenDocuments: { name: 'mail-token-documents', points: 1_200, windowSeconds: 60 },
  discovery: { name: 'discovery', points: 120, windowSeconds: 60 },
  pushReceive: { name: 'push-receive', points: 120, windowSeconds: 60 },
} satisfies Record<string, RateRule>;

interface Window {
  used: number;
  resetsAt: number;
}

/** Entries kept at most; reaching it drops expired windows first and then the oldest ones. */
const MAX_ENTRIES = 50_000;

/**
 * Request counters in the memory of the process. The control plane of a stage runs as one instance, so
 * the counters need no shared store; with several instances every one of them would count on its own
 * and the effective limit would grow by that factor.
 */
@Injectable()
export class RequestLimiter {
  private readonly windows = new Map<string, Window>();

  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  private slot(rule: RateRule, key: string, now: number): Window {
    const storageKey = `${rule.name}:${key}`;
    const found = this.windows.get(storageKey);
    if (found && found.resetsAt > now) return found;
    if (this.windows.size >= MAX_ENTRIES) this.evict(now);
    const created = { used: 0, resetsAt: now + rule.windowSeconds * 1000 };
    this.windows.set(storageKey, created);
    return created;
  }

  private evict(now: number): void {
    for (const [key, window] of this.windows) if (window.resetsAt <= now) this.windows.delete(key);
    // Still full: the map keeps insertion order, so the first entries are the oldest windows.
    for (const key of this.windows.keys()) {
      if (this.windows.size < MAX_ENTRIES * 0.9) break;
      this.windows.delete(key);
    }
  }

  private refusal(window: Window, now: number): DomainProblem {
    const retryAfter = Math.max(1, Math.ceil((window.resetsAt - now) / 1000));
    return new DomainProblem(429, 'rate-limited', 'Too Many Requests', 'The request limit is spent.', {
      retryAfterSeconds: retryAfter,
    });
  }

  /** Counts one request of `key`; throws 429 Problem Details (with `Retry-After`) once the window is spent. */
  take(rule: RateRule, key: string): void {
    const now = this.clock().getTime();
    const window = this.slot(rule, key, now);
    window.used += 1;
    if (window.used > rule.points) throw this.refusal(window, now);
  }

  /** Throws 429 when `key` has already spent the rule, without counting a request. */
  assertOpen(rule: RateRule, key: string): void {
    const now = this.clock().getTime();
    const found = this.windows.get(`${rule.name}:${key}`);
    if (found && found.resetsAt > now && found.used >= rule.points) throw this.refusal(found, now);
  }

  /** Counts a hit without refusing it, for events that are counted after the fact (failed sign-ins). */
  record(rule: RateRule, key: string): void {
    const now = this.clock().getTime();
    this.slot(rule, key, now).used += 1;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
