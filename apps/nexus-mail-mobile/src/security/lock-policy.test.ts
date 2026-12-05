// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/security/lock-policy.test.ts
// Responsibility:   Implements lock-policy.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { LOCK_GRACE_MS, LockPolicy } from './lock-policy';

describe('LockPolicy', () => {
  it('starts locked only when the lock is on', () => {
    expect(new LockPolicy(() => true).locked).toBe(true);
    expect(new LockPolicy(() => false).locked).toBe(false);
  });

  it('locks after a long time in the background, not after a short trip', () => {
    let clock = 0;
    const policy = new LockPolicy(
      () => true,
      () => clock,
    );
    policy.unlock();
    policy.onBackground();
    clock = LOCK_GRACE_MS - 1;
    expect(policy.onForeground()).toBe(false);
    policy.onBackground();
    clock += LOCK_GRACE_MS + 1;
    expect(policy.onForeground()).toBe(true);
    policy.unlock();
    expect(policy.locked).toBe(false);
  });

  it('measures from the first time the app left, even when told twice', () => {
    let clock = 0;
    const policy = new LockPolicy(
      () => true,
      () => clock,
    );
    policy.unlock();
    policy.onBackground();
    clock = 20_000;
    policy.onBackground();
    clock = LOCK_GRACE_MS + 1;
    expect(policy.onForeground()).toBe(true);
  });

  it('never locks while the lock is off, and unlocks when it is switched off', () => {
    let on = false;
    let clock = 0;
    const policy = new LockPolicy(
      () => on,
      () => clock,
    );
    policy.onBackground();
    clock = 10 * LOCK_GRACE_MS;
    expect(policy.onForeground()).toBe(false);
    on = true;
    policy.onBackground();
    clock *= 2;
    expect(policy.onForeground()).toBe(true);
    on = false;
    policy.refresh();
    expect(policy.locked).toBe(false);
    on = true;
    policy.refresh();
    expect(policy.locked).toBe(false);
  });

  it('does nothing when the app was never in the background', () => {
    const policy = new LockPolicy(() => true);
    policy.unlock();
    expect(policy.onForeground()).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
