// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/reminder-sync.test.tsx
// Responsibility:   Implements reminder-sync.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountNative, unmountAll } from '../test-support/native-tree.js';

interface Planner {
  subscribe: (listener: () => void) => () => void;
  snapshot: () => { objects: string[] };
}

const mocks = vi.hoisted(() => ({
  scheduleReminders: vi.fn<(objects: unknown, zone: string, locale: string) => Promise<void>>(),
  clearReminders: vi.fn<() => Promise<void>>(),
  planner: null as unknown,
  userSettings: { timeZone: 'Europe/Warsaw' },
  ui: { settings: { notifications: true }, translator: { locale: 'pl' } },
}));

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  ...(await import('../test-support/native-tree.js')).reactShim,
}));
vi.mock('@nexus-mail/client-core/react', async () => (await import('../test-support/native-modules.js')).clientCoreReact);
vi.mock('../push/reminders', () => ({
  scheduleReminders: mocks.scheduleReminders,
  clearReminders: mocks.clearReminders,
}));
vi.mock('../runtime/account-provider', () => ({
  useAccount: () => ({ collaboration: { planner: mocks.planner }, userSettings: mocks.userSettings }),
}));
vi.mock('../runtime/ui-context', () => ({ useUi: () => mocks.ui }));

const { ReminderSync } = await import('./reminder-sync.js');

function makePlanner(): Planner & { emit: (objects: string[]) => void } {
  let state = { objects: ['first'] };
  const listeners = new Set<() => void>();
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => state,
    emit: (objects) => {
      state = { objects };
      for (const listener of listeners) listener();
    },
  };
}

beforeEach(() => {
  mocks.scheduleReminders.mockReset().mockResolvedValue(undefined);
  mocks.clearReminders.mockReset().mockResolvedValue(undefined);
  mocks.planner = makePlanner();
  mocks.userSettings = { timeZone: 'Europe/Warsaw' };
  mocks.ui = { settings: { notifications: true }, translator: { locale: 'pl' } };
});

afterEach(() => {
  unmountAll();
});

describe('reminder sync', () => {
  it('shows nothing and schedules nothing without an offline calendar', async () => {
    mocks.planner = null;
    const screen = await mountNative(<ReminderSync />);
    expect(screen.root).toEqual([]);
    expect(mocks.scheduleReminders).not.toHaveBeenCalled();
    expect(mocks.clearReminders).not.toHaveBeenCalled();
  });

  it('schedules the reminders of the stored events in the zone of the person while notifications are on', async () => {
    const screen = await mountNative(<ReminderSync />);
    expect(screen.root).toEqual([]);
    expect(mocks.scheduleReminders).toHaveBeenCalledWith(['first'], 'Europe/Warsaw', 'pl');
    expect(mocks.clearReminders).not.toHaveBeenCalled();
  });

  it('uses the zone of the device when the person set none', async () => {
    mocks.userSettings = { timeZone: '' };
    await mountNative(<ReminderSync />);
    expect(mocks.scheduleReminders).toHaveBeenCalledWith(['first'], Intl.DateTimeFormat().resolvedOptions().timeZone, 'pl');
  });

  it('removes the scheduled reminders while notifications are off', async () => {
    mocks.ui = { settings: { notifications: false }, translator: { locale: 'pl' } };
    await mountNative(<ReminderSync />);
    expect(mocks.clearReminders).toHaveBeenCalledTimes(1);
    expect(mocks.scheduleReminders).not.toHaveBeenCalled();
  });

  it('schedules again when the events change, and does not when nothing changed', async () => {
    const planner = mocks.planner as ReturnType<typeof makePlanner>;
    const screen = await mountNative(<ReminderSync />);
    await screen.update(<ReminderSync />);
    expect(mocks.scheduleReminders).toHaveBeenCalledTimes(1);
    planner.emit(['first', 'second']);
    await screen.settle();
    expect(mocks.scheduleReminders).toHaveBeenCalledTimes(2);
    expect(mocks.scheduleReminders).toHaveBeenLastCalledWith(['first', 'second'], 'Europe/Warsaw', 'pl');
  });

  it('schedules again in the new language', async () => {
    const screen = await mountNative(<ReminderSync />);
    mocks.ui = { settings: { notifications: true }, translator: { locale: 'en' } };
    await screen.update(<ReminderSync />);
    expect(mocks.scheduleReminders).toHaveBeenLastCalledWith(['first'], 'Europe/Warsaw', 'en');
  });

  it('carries on when the system refuses the reminders', async () => {
    mocks.scheduleReminders.mockRejectedValue(new Error('no permission'));
    const screen = await mountNative(<ReminderSync />);
    expect(screen.root).toEqual([]);
    mocks.ui = { settings: { notifications: false }, translator: { locale: 'pl' } };
    mocks.clearReminders.mockRejectedValue(new Error('no permission'));
    await screen.update(<ReminderSync />);
    expect(mocks.clearReminders).toHaveBeenCalledTimes(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
