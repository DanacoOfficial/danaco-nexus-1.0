// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/data/use-background-sync.test.tsx
// Responsibility:   Implements use-background-sync.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { MailAccount } from '@nexus-mail/client-core';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackgroundSync } from './use-background-sync.js';
import type { Replica } from './replica.js';

const mocks = vi.hoisted(() => ({ wakeDue: vi.fn() }));
vi.mock('@nexus-mail/client-core', async (original) => ({
  ...(await original<typeof import('@nexus-mail/client-core')>()),
  wakeDue: mocks.wakeDue,
}));

const { useBackgroundSync } = await import('./use-background-sync.js');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mailbox = (role: string) => ({ id: `${role}-id`, role });

function replicaOf(over: { online?: boolean; boxes?: unknown[]; states?: string[]; delivered?: number; waiting?: number; collaboration?: unknown } = {}) {
  const states = [...(over.states ?? ['s1', 's1'])];
  const replica = {
    store: { state: vi.fn(() => Promise.resolve(states.shift() ?? 's1')) },
    repository: {
      online: over.online ?? true,
      sync: vi.fn(() => Promise.resolve()),
      mailboxes: vi.fn(() => Promise.resolve(over.boxes ?? [mailbox('inbox'), mailbox('drafts'), mailbox('sent')])),
    },
    outbox: {
      flush: vi.fn((_mail: unknown, _folders: unknown) => Promise.resolve({ delivered: Array.from({ length: over.delivered ?? 0 }, () => 'm'), failed: [], offline: false })),
      waiting: vi.fn(() => Promise.resolve(over.waiting ?? 0)),
    },
    collaboration: over.collaboration ?? null,
  };
  return replica;
}

const account = (name: string) => ({ mail: { name } }) as unknown as MailAccount;

let root: Root | null = null;
let handle: { runNow: () => void } | null = null;

const callbacks = () => ({
  onChanged: vi.fn(),
  onOnline: vi.fn(),
  onDelivered: vi.fn(),
  onWoken: vi.fn(),
  onWaiting: vi.fn(),
});

function Probe(props: BackgroundSync) {
  handle = useBackgroundSync(props);
  return null;
}

async function mount(options: BackgroundSync) {
  await act(async () => {
    root ??= createRoot(document.createElement('div'));
    root.render(<Probe {...options} />);
    await vi.advanceTimersByTimeAsync(0);
  });
}

function setup(over: Parameters<typeof replicaOf>[0] = {}, ownOver: Parameters<typeof replicaOf>[0] = {}) {
  const replica = replicaOf(over);
  const own = replicaOf(ownOver);
  const events = callbacks();
  const options: BackgroundSync = {
    account: account('shown'),
    replica: replica as unknown as Replica,
    ownAccount: account('own'),
    ownReplica: own as unknown as Replica,
    ...events,
  };
  return { replica, own, events, options };
}

beforeEach(() => {
  vi.useFakeTimers();
  mocks.wakeDue.mockReset().mockResolvedValue(0);
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  vi.useRealTimers();
});

describe('background round', () => {
  it('runs at once: syncs the copy, reports the connection, sends the outbox and counts what waits', async () => {
    const { replica, own, events, options } = setup({ waiting: 0 }, { waiting: 2 });
    await mount(options);
    expect(replica.repository.sync).toHaveBeenCalledTimes(1);
    expect(events.onOnline).toHaveBeenCalledWith(true);
    expect(events.onChanged).not.toHaveBeenCalled();
    expect(own.outbox.flush).toHaveBeenCalledTimes(1);
    const folders = (own.outbox.flush.mock.calls[0]![1] as () => unknown)();
    expect(folders).toEqual({ drafts: 'drafts-id', sent: 'sent-id' });
    expect(events.onDelivered).not.toHaveBeenCalled();
    expect(events.onWaiting).toHaveBeenCalledWith(2);
  });

  it('tells the lists to load again when the copy changed, and wakes snoozed messages that are due', async () => {
    mocks.wakeDue.mockResolvedValue(3);
    const { events, options } = setup({ states: ['s1', 's2'] });
    await mount(options);
    expect(mocks.wakeDue).toHaveBeenCalledWith(options.account.mail, expect.any(Array), expect.any(Date));
    expect(events.onWoken).toHaveBeenCalledWith(3);
    expect(events.onChanged).toHaveBeenCalledTimes(2);
  });

  it('goes on when waking messages fails', async () => {
    mocks.wakeDue.mockRejectedValue(new Error('server error'));
    const { events, options } = setup();
    await mount(options);
    expect(events.onWoken).not.toHaveBeenCalled();
    expect(events.onWaiting).toHaveBeenCalled();
  });

  it('reports the delivered messages and loads the lists again', async () => {
    const { events, options } = setup({}, { delivered: 2 });
    await mount(options);
    expect(events.onDelivered).toHaveBeenCalledWith(2);
    expect(events.onChanged).toHaveBeenCalledTimes(1);
  });

  it('does not wake or send while the server cannot be reached', async () => {
    const { replica, own, events, options } = setup({ online: false }, { online: false });
    await mount(options);
    expect(events.onOnline).toHaveBeenCalledWith(false);
    expect(mocks.wakeDue).not.toHaveBeenCalled();
    expect(own.outbox.flush).not.toHaveBeenCalled();
    expect(replica.repository.mailboxes).not.toHaveBeenCalled();
    expect(events.onWaiting).toHaveBeenCalled();
  });

  it('does not send when the folders for drafts and sent messages are not known', async () => {
    const { own, events, options } = setup({}, { boxes: [mailbox('inbox')] });
    await mount(options);
    expect(own.outbox.flush).not.toHaveBeenCalled();
    expect(events.onWaiting).toHaveBeenCalled();
  });

  it('keeps calendar, contacts and notes in step with the connection', async () => {
    const part = (online: boolean) => ({ snapshot: () => ({ online }), setOnline: vi.fn(() => Promise.resolve()), sync: vi.fn(() => Promise.resolve()) });
    const planner = part(false);
    const people = part(true);
    const { options } = setup({}, { collaboration: { planner, people, notes: null } });
    await mount(options);
    expect(planner.setOnline).toHaveBeenCalledWith(true);
    expect(planner.sync).not.toHaveBeenCalled();
    expect(people.sync).toHaveBeenCalledTimes(1);
    expect(people.setOnline).not.toHaveBeenCalled();
    const offline = part(true);
    const second = setup({ online: false }, { online: false, collaboration: { planner: offline, people: null, notes: null } });
    await mount(second.options);
    expect(offline.sync).not.toHaveBeenCalled();
    expect(offline.setOnline).toHaveBeenCalledWith(false);
  });

  it('survives a failed round and tries again at the next one', async () => {
    const { replica, options } = setup();
    replica.repository.sync.mockRejectedValueOnce(new Error('down'));
    await mount(options);
    expect(replica.repository.sync).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(replica.repository.sync).toHaveBeenCalledTimes(2);
  });
});

describe('when rounds run', () => {
  it('every half minute, when the network is back and on demand, but never two at once', async () => {
    const { replica, options } = setup();
    let release: () => void = () => undefined;
    replica.repository.sync.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    await mount(options);
    expect(replica.repository.sync).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(replica.repository.sync).toHaveBeenCalledTimes(1);
    await act(async () => {
      release();
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(replica.repository.sync).toHaveBeenCalledTimes(2);
    await act(async () => {
      handle?.runNow();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(replica.repository.sync).toHaveBeenCalledTimes(3);
  });

  it('stop when the screen goes away', async () => {
    const { replica, options } = setup();
    await mount(options);
    act(() => {
      root?.unmount();
    });
    root = null;
    await vi.advanceTimersByTimeAsync(60_000);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(replica.repository.sync).toHaveBeenCalledTimes(1);
  });

  it('use the callbacks of the latest render', async () => {
    const { options } = setup({ states: ['s1', 's2', 's2', 's3'] });
    await mount(options);
    const later = callbacks();
    await mount({ ...options, ...later });
    await act(async () => {
      handle?.runNow();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(later.onChanged).toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
