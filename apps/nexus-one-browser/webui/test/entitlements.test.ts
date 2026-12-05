// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/entitlements.test.ts
// Responsibility:   Implements entitlements.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ENTITLEMENTS_INTERVAL_MS,
  EntitlementsWatcher,
  fetchEntitlements,
  planName,
  type EntitlementsState,
} from '../src/entitlements.js';
import { FakeBridge, json } from './support.js';

const ACTIVE = {
  plan: 'pro',
  aktywny: true,
  asystent: true,
  chmura: true,
  kredyty: 420,
  zakup_url: 'https://nexus.test/portal/cennik?z=nexus-one',
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('entitlements of the account', () => {
  it('reads them from the Nexus API', async () => {
    const urls: string[] = [];
    const fetchImpl = (async (url: RequestInfo | URL) => {
      urls.push(String(url));
      return json(ACTIVE);
    }) as typeof fetch;
    expect(await fetchEntitlements(fetchImpl, 'https://nexus.test')).toEqual(ACTIVE);
    expect(urls).toEqual(['https://nexus.test/api/nexus-one/permissions']);
  });

  it('turns a refusal into an error that carries the code', async () => {
    const refused = (async () => json({ kod: 'wymagana_usluga_nexus' }, 402)) as typeof fetch;
    await expect(fetchEntitlements(refused, 'https://nexus.test')).rejects.toMatchObject({
      code: 'wymagana_usluga_nexus',
    });
  });

  it('names the plan from its code', () => {
    expect(planName('pro')).toBe('Pro');
    expect(planName('bez_limitu')).toBe('Bez limitu');
    expect(planName('')).toBe('');
  });
});

describe('entitlements watcher', () => {
  function watch(bridge: FakeBridge, answer: () => Response) {
    const states: EntitlementsState[] = [];
    const calls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      calls.push(new Request(input).url);
      return answer();
    }) as typeof fetch;
    const watcher = new EntitlementsWatcher(bridge, (state) => states.push(state), fetchImpl);
    return { watcher, states, calls };
  }

  it('reads at start and every 15 minutes until stopped', async () => {
    const { watcher, states, calls } = watch(new FakeBridge(), () => json(ACTIVE));
    watcher.start();
    // Reading the body of the answer takes a task of the browser, not only microtasks.
    await vi.waitFor(() => expect(states).toEqual([{ kind: 'ready', value: ACTIVE }]));
    await vi.advanceTimersByTimeAsync(ENTITLEMENTS_INTERVAL_MS);
    await vi.advanceTimersByTimeAsync(ENTITLEMENTS_INTERVAL_MS);
    expect(calls).toHaveLength(3);
    watcher.stop();
    await vi.advanceTimersByTimeAsync(ENTITLEMENTS_INTERVAL_MS * 2);
    expect(calls).toHaveLength(3);
  });

  it('shows an account without a plan as it is', async () => {
    const none = { ...ACTIVE, plan: null, aktywny: false, kredyty: null };
    const { watcher, states } = watch(new FakeBridge(), () => json(none));
    await watcher.refresh();
    expect(states).toEqual([{ kind: 'ready', value: none }]);
  });

  it('does not call the API when nobody is signed in and reads again after sign-in', async () => {
    const bridge = new FakeBridge();
    bridge.config.signedIn = false;
    const { watcher, states, calls } = watch(bridge, () => json(ACTIVE));
    watcher.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(states).toEqual([{ kind: 'signed-out' }]);
    expect(calls).toEqual([]);
    bridge.config = { ...bridge.config, signedIn: true };
    bridge.accountChanged();
    await vi.waitFor(() => expect(states.at(-1)).toEqual({ kind: 'ready', value: ACTIVE }));
    watcher.stop();
  });

  it('reports an unreachable service and recovers on the next read', async () => {
    let up = false;
    const { watcher, states } = watch(new FakeBridge(), () =>
      up ? json(ACTIVE) : json({ detail: 'down' }, 503),
    );
    await watcher.refresh();
    expect(states).toEqual([{ kind: 'unavailable' }]);
    up = true;
    await watcher.refresh();
    expect(states.at(-1)).toEqual({ kind: 'ready', value: ACTIVE });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
