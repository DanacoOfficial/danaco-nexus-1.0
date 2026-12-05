// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/data/use-replica.test.tsx
// Responsibility:   Implements use-replica.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { MailAccount } from '@nexus-mail/client-core';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import type { Replica } from './replica.js';

const mocks = vi.hoisted(() => ({ openReplica: vi.fn(), calendarFeed: vi.fn() }));
vi.mock('./replica.js', () => ({ openReplica: mocks.openReplica }));
vi.mock('../runtime.js', () => ({ serverProxy: { calendarFeed: mocks.calendarFeed } }));

const { useReplica } = await import('./use-replica.js');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const account = (id: string) => ({ mail: { accountId: id } }) as unknown as MailAccount;
const replicaOf = (id: string) => ({ accountId: id, store: { close: vi.fn() } }) as unknown as Replica;
const closes = (replica: Replica) => (replica.store as unknown as { close: Mock }).close;

let root: Root | null = null;
let seen: (Replica | null)[] = [];

function Probe(props: { account: MailAccount | null; mailOnly: boolean }) {
  seen.push(useReplica(props.account, props.mailOnly));
  return null;
}

async function mount(props: { account: MailAccount | null; mailOnly: boolean }) {
  await act(async () => {
    root ??= createRoot(document.createElement('div'));
    root.render(<Probe {...props} />);
    await Promise.resolve();
  });
}

beforeEach(() => {
  seen = [];
  mocks.openReplica.mockReset();
  mocks.calendarFeed.mockReset();
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
});

describe('copy of the mailbox shown', () => {
  it('is none without an account', async () => {
    await mount({ account: null, mailOnly: false });
    expect(seen.at(-1)).toBeNull();
    expect(mocks.openReplica).not.toHaveBeenCalled();
  });

  it('is opened for the account and handed over when ready, with the mode and a reader of calendars from the web', async () => {
    const opened = replicaOf('acc-1');
    mocks.openReplica.mockResolvedValue(opened);
    mocks.calendarFeed.mockResolvedValue('BEGIN:VCALENDAR');
    const shown = account('acc-1');
    await mount({ account: shown, mailOnly: true });
    expect(seen.at(-1)).toBe(opened);
    const [account1, storage, options] = mocks.openReplica.mock.calls[0] as unknown as [MailAccount, Storage, { mailOnly: boolean; readFeed: (url: string) => Promise<string> }];
    expect(account1).toBe(shown);
    expect(storage).toBe(localStorage);
    expect(options.mailOnly).toBe(true);
    expect(await options.readFeed('https://example.org/a.ics')).toBe('BEGIN:VCALENDAR');
    expect(mocks.calendarFeed).toHaveBeenCalledWith('https://example.org/a.ics');
  });

  it('is closed when the screen goes away or another account is shown', async () => {
    const first = replicaOf('acc-1');
    const second = replicaOf('acc-2');
    mocks.openReplica.mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    await mount({ account: account('acc-1'), mailOnly: false });
    await mount({ account: account('acc-2'), mailOnly: false });
    expect(closes(first)).toHaveBeenCalledTimes(1);
    expect(seen.at(-1)).toBe(second);
    await mount({ account: null, mailOnly: false });
    expect(closes(second)).toHaveBeenCalledTimes(1);
    expect(seen.at(-1)).toBeNull();
  });

  it('closes a copy that opens after the screen was gone', async () => {
    const late = replicaOf('acc-1');
    let finish: (value: Replica) => void = () => undefined;
    mocks.openReplica.mockReturnValue(
      new Promise<Replica>((resolve) => {
        finish = resolve;
      }),
    );
    await mount({ account: account('acc-1'), mailOnly: false });
    await act(async () => {
      root?.unmount();
      await Promise.resolve();
    });
    root = null;
    await act(async () => {
      finish(late);
      await Promise.resolve();
    });
    expect(closes(late)).toHaveBeenCalledTimes(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
