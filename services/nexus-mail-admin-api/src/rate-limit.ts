// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/rate-limit.ts
// Responsibility:   Implements rate-limit.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** A fixed window: `points` requests of one key in `windowSeconds`. */
export interface RateRule {
  name: string;
  points: number;
  windowSeconds: number;
}

/**
 * Limits of the portal API (ADR-0081): the people of the portal are counted per verified person, because the
 * portal's web application calls from its own address; rejected tokens are counted per client address.
 */
export const RATE_RULES = {
  person: { name: 'person', points: 600, windowSeconds: 60 },
  badToken: { name: 'bad-token', points: 60, windowSeconds: 60 },
} satisfies Record<string, RateRule>;

/** Refusal of a request over its limit; the filter turns it into 429 with `Retry-After`. */
export class Throttled extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super('rate limited');
    this.name = 'Throttled';
  }
}

interface Window {
  used: number;
  resetsAt: number;
}

/** Entries kept at most; reaching it drops expired windows first and then the oldest ones. */
const MAX_ENTRIES = 50_000;

/**
 * Request counters in the memory of the process. The portal API of a stage runs as one instance, so the counters
 * need no shared store; with several instances every one of them would count on its own.
 */
export class RequestLimiter {
  private readonly windows = new Map<string, Window>();

  constructor(private readonly clock: () => number = Date.now) {}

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
    for (const key of this.windows.keys()) {
      if (this.windows.size < MAX_ENTRIES * 0.9) break;
      this.windows.delete(key);
    }
  }

  private refusal(window: Window, now: number): Throttled {
    return new Throttled(Math.max(1, Math.ceil((window.resetsAt - now) / 1000)));
  }

  /** Counts one request of `key`; throws once the window is spent. */
  take(rule: RateRule, key: string): void {
    const now = this.clock();
    const window = this.slot(rule, key, now);
    window.used += 1;
    if (window.used > rule.points) throw this.refusal(window, now);
  }

  /** Throws when `key` has already spent the rule, without counting a request. */
  assertOpen(rule: RateRule, key: string): void {
    const now = this.clock();
    const found = this.windows.get(`${rule.name}:${key}`);
    if (found && found.resetsAt > now && found.used >= rule.points) throw this.refusal(found, now);
  }

  /** Counts a hit without refusing it, for events counted after the fact (rejected tokens). */
  record(rule: RateRule, key: string): void {
    const now = this.clock();
    this.slot(rule, key, now).used += 1;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
