// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/storage-helpers.test.ts
// Responsibility:   Implements storage-helpers.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarApi, Identity } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { forgetSession, recallSession, rememberSession } from './last-session';
import { recallIdentities, rememberIdentities } from './identity-cache';
import { addProposedEvent, createEventFromMessage, createTaskFromMessage } from '@nexus-mail/client-core';
import { clearServiceWorkerCache, registerServiceWorker } from './service-worker';

function storage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

const refusing = {
  getItem: () => {
    throw new Error('denied');
  },
  setItem: () => {
    throw new Error('denied');
  },
  removeItem: () => {
    throw new Error('denied');
  },
};

describe('the session remembered for offline start', () => {
  it('keeps the accounts, and forgets them at sign-out', () => {
    const browser = storage();
    expect(recallSession(browser)).toBeNull();
    rememberSession(
      { accountId: 'a1', accounts: [{ id: 'a1', name: 'jan@example.com', personal: true }] },
      browser,
    );
    expect(recallSession(browser)).toEqual({
      accountId: 'a1',
      accounts: [{ id: 'a1', name: 'jan@example.com', personal: true }],
    });
    forgetSession(browser);
    expect(recallSession(browser)).toBeNull();
  });

  it('refuses stored data of the wrong shape and survives refusing storage', () => {
    const browser = storage();
    browser.setItem('nm-last-session', '{"accountId":5}');
    expect(recallSession(browser)).toBeNull();
    browser.setItem('nm-last-session', '{broken');
    expect(recallSession(browser)).toBeNull();
    expect(recallSession(refusing)).toBeNull();
    expect(() => {
      rememberSession({ accountId: 'a', accounts: [] }, refusing);
      forgetSession(refusing);
    }).not.toThrow();
  });
});

describe('sender identities remembered for writing offline', () => {
  const identity = { id: 'i1', name: 'Jan', email: 'jan@example.com' } as Identity;

  it('keeps and returns them, and returns none when nothing usable is stored', () => {
    const browser = storage();
    expect(recallIdentities(browser)).toEqual([]);
    rememberIdentities([identity], browser);
    expect(recallIdentities(browser)).toEqual([identity]);
    browser.setItem('nm-identities', '{"not":"a list"}');
    expect(recallIdentities(browser)).toEqual([]);
    browser.setItem('nm-identities', '{broken');
    expect(recallIdentities(browser)).toEqual([]);
    expect(recallIdentities(refusing)).toEqual([]);
    expect(() => {
      rememberIdentities([identity], refusing);
    }).not.toThrow();
  });
});

describe('items made from a message', () => {
  function calendar(defaultOne = true) {
    return {
      calendars: vi.fn(() =>
        Promise.resolve([
          { id: 'work', name: 'Praca', isSubscribed: true, sortOrder: 1 },
          { id: 'main', name: 'Moj', isDefault: defaultOne, isSubscribed: true, sortOrder: 0 },
        ]),
      ),
      save: vi.fn(() => Promise.resolve({ id: 'new' })),
    } as unknown as Pick<CalendarApi, 'calendars' | 'save'> & { save: ReturnType<typeof vi.fn> };
  }

  it('adds a proposed event to the default calendar, or the first one', async () => {
    const api = calendar();
    await addProposedEvent(
      api,
      { title: 'Spotkanie', start: '2026-10-12T09:00:00Z', durationMinutes: 45 },
      'Europe/Warsaw',
    );
    expect(api.save).toHaveBeenCalledWith({
      calendarIds: { main: true },
      title: 'Spotkanie',
      start: '2026-10-12T09:00:00',
      timeZone: 'Europe/Warsaw',
      duration: 'PT45M',
    });
    const none = calendar(false);
    await addProposedEvent(none, { title: 'x', start: '2026-10-12T09:00:00', durationMinutes: 5 }, 'UTC');
    expect(none.save).toHaveBeenCalledWith(expect.objectContaining({ calendarIds: { work: true } }));
    const empty = { calendars: () => Promise.resolve([]), save: vi.fn() };
    await expect(
      addProposedEvent(empty, { title: 'x', start: '2026-10-12T09:00:00', durationMinutes: 5 }, 'UTC'),
    ).rejects.toThrow('no calendar');
  });

  it('makes a task named after the message', async () => {
    const api = calendar();
    await createTaskFromMessage(api, 'Odpowiedzieć Annie', 'Europe/Warsaw');
    expect(api.save).toHaveBeenCalledWith({
      '@type': 'Task',
      calendarIds: { main: true },
      title: 'Odpowiedzieć Annie',
      timeZone: 'Europe/Warsaw',
      progress: 'needs-action',
    });
  });

  it('makes an hour-long event starting at the next full hour', async () => {
    const api = calendar();
    await createEventFromMessage(api, 'Plan', new Date(2026, 9, 11, 10, 25), 'Europe/Warsaw');
    expect(api.save).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Plan', start: '2026-10-11T11:00:00', duration: 'PT60M' }),
    );
  });
});

describe('service worker', () => {
  it('registers the worker and says whether it worked', async () => {
    const register = vi.fn(() => Promise.resolve({}));
    expect(await registerServiceWorker({ register } as never)).toBe(true);
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
    expect(
      await registerServiceWorker({ register: () => Promise.reject(new Error('blocked')) } as never),
    ).toBe(false);
    expect(await registerServiceWorker(undefined)).toBe(false);
  });

  it('asks the active worker to drop the stored page', async () => {
    const postMessage = vi.fn();
    await clearServiceWorkerCache({
      getRegistration: () => Promise.resolve({ active: { postMessage } }),
    } as never);
    expect(postMessage).toHaveBeenCalledWith({ type: 'nexus-clear-cache' });
    await expect(
      clearServiceWorkerCache({ getRegistration: () => Promise.reject(new Error('x')) } as never),
    ).resolves.toBeUndefined();
    await expect(
      clearServiceWorkerCache({ getRegistration: () => Promise.resolve(undefined) } as never),
    ).resolves.toBeUndefined();
    await expect(clearServiceWorkerCache(undefined)).resolves.toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
