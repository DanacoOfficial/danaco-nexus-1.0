// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/pager.test.ts
// Responsibility:   Implements pager.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email, Mailbox, PageRequest } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { listFilter, listFilters, MessagePager } from './pager.js';

const email = (id: string): Email => ({ id, keywords: {} }) as unknown as Email;

function source(all: string[]) {
  const requests: PageRequest[] = [];
  return {
    requests,
    page: (request: PageRequest) => {
      requests.push(request);
      const ids = all.slice(request.position ?? 0, (request.position ?? 0) + request.limit);
      return Promise.resolve({
        query: {
          accountId: 'a',
          queryState: 'q',
          canCalculateChanges: false,
          position: request.position ?? 0,
          ids,
          total: all.length,
        },
        emails: { accountId: 'a', state: 's', list: ids.map(email), notFound: [] },
      });
    },
  };
}

describe('MessagePager', () => {
  it('loads page after page until the list is exhausted', async () => {
    const api = source(['1', '2', '3', '4', '5']);
    const pager = new MessagePager(api, { inMailbox: 'inbox' }, 2);
    expect((await pager.loadMore()).map((item) => item.id)).toEqual(['1', '2']);
    expect((await pager.loadMore()).map((item) => item.id)).toEqual(['3', '4']);
    expect(pager.exhausted).toBe(false);
    await pager.loadMore();
    expect(pager.exhausted).toBe(true);
    expect(await pager.loadMore()).toEqual([]);
    expect(pager.items).toHaveLength(5);
    expect(pager.total).toBe(5);
    expect(api.requests.map((request) => request.position)).toEqual([0, 2, 4]);
    expect(api.requests[0]).toMatchObject({ filter: { inMailbox: 'inbox' }, collapseThreads: true });
  });

  it('asks for single messages when the list is not shown as conversations', async () => {
    const api = source(['1']);
    await new MessagePager(api, null, 10, null, false).loadMore();
    expect(api.requests[0]).toMatchObject({ collapseThreads: false });
  });

  it('sends no filter for an unfiltered list and skips messages seen already', async () => {
    const api = source(['1', '2']);
    const pager = new MessagePager(api, null, 10);
    await pager.loadMore();
    expect(api.requests[0]).not.toHaveProperty('filter');
    expect(pager.exhausted).toBe(true);
  });

  it('ignores ids the server did not return and duplicates', async () => {
    const pager = new MessagePager(
      {
        page: () =>
          Promise.resolve({
            query: {
              accountId: 'a',
              queryState: 'q',
              canCalculateChanges: false,
              position: 0,
              ids: ['1', 'gone', '1'],
            },
            emails: { accountId: 'a', state: 's', list: [email('1')], notFound: ['gone'] },
          }),
      },
      null,
      3,
    );
    expect((await pager.loadMore()).map((item) => item.id)).toEqual(['1']);
    expect(pager.total).toBeNull();
  });

  it('patches and removes loaded messages', async () => {
    const pager = new MessagePager(source(['1', '2']), null, 10);
    await pager.loadMore();
    pager.patch('1', (item) => ({ ...item, keywords: { $seen: true } }));
    expect(pager.items[0]?.keywords).toEqual({ $seen: true });
    pager.remove(['2']);
    expect(pager.items.map((item) => item.id)).toEqual(['1']);
    expect(pager.total).toBe(1);
  });
});

describe('listFilter', () => {
  const mailboxes = [
    { id: 'm1', name: 'Praca', role: null },
    { id: 'm2', name: 'Inbox', role: 'inbox' },
  ] as Pick<Mailbox, 'id' | 'name' | 'role'>[];
  const now = new Date('2026-10-11T10:00:00Z');

  it('is empty for no constraints', () => {
    expect(listFilter({ mailboxId: null, search: '', unreadOnly: false }, mailboxes, now)).toBeNull();
  });

  it('uses a single condition as it is', () => {
    expect(listFilter({ mailboxId: 'm1', search: '', unreadOnly: false }, mailboxes, now)).toEqual({
      inMailbox: 'm1',
    });
  });

  it('combines folder, unread switch and search', () => {
    expect(listFilter({ mailboxId: 'm1', search: 'from:anna', unreadOnly: true }, mailboxes, now)).toEqual({
      operator: 'AND',
      conditions: [{ inMailbox: 'm1' }, { notKeyword: '$seen' }, { from: 'anna' }],
    });
  });

  it('resolves in: to a folder by role or name', () => {
    expect(listFilter({ mailboxId: null, search: 'in:praca', unreadOnly: false }, mailboxes, now)).toEqual({
      inMailbox: 'm1',
    });
    expect(listFilter({ mailboxId: null, search: 'in:inbox', unreadOnly: false }, mailboxes, now)).toEqual({
      inMailbox: 'm2',
    });
  });
});

describe('pinned messages', () => {
  const now = new Date('2026-10-12T10:00:00Z');
  const mailboxes = [{ id: 'm2', name: 'Odebrane', role: 'inbox' }] as Pick<Mailbox, 'id' | 'name' | 'role'>[];
  it('splits a folder list into the pinned block and the rest, and leaves searches alone', () => {
    const folder = listFilters({ mailboxId: 'm2', search: '', unreadOnly: false }, mailboxes, now);
    expect(folder.pinned).toEqual({
      operator: 'AND',
      conditions: [{ inMailbox: 'm2' }, { hasKeyword: '$pinned' }],
    });
    expect(folder.filter).toEqual({
      operator: 'AND',
      conditions: [{ inMailbox: 'm2' }, { notKeyword: '$pinned' }],
    });
    const searched = listFilters({ mailboxId: null, search: 'faktura', unreadOnly: false }, mailboxes, now);
    expect(searched.pinned).toBeNull();
  });

  it('shows the pinned block above the first page and does not count it in the position', async () => {
    const requests: PageRequest[] = [];
    const lists: Record<string, string[]> = { pinned: ['p1'], rest: ['1', '2', '3'] };
    const pager = new MessagePager(
      {
        page: (request) => {
          requests.push(request);
          const ids = (request.filter === PINNED ? lists['pinned'] : lists['rest']) ?? [];
          return Promise.resolve({
            query: { accountId: 'a', queryState: 'q', canCalculateChanges: false, position: 0, ids, total: ids.length },
            emails: { accountId: 'a', state: 's', list: ids.map(email), notFound: [] },
          });
        },
      },
      REST,
      10,
      PINNED,
    );
    await pager.loadMore();
    expect(pager.items.map((item) => item.id)).toEqual(['p1', '1', '2', '3']);
    expect(requests).toHaveLength(2);
    expect(requests[1]?.position).toBe(0);
  });
});

const PINNED = { hasKeyword: '$pinned' };
const REST = { notKeyword: '$pinned' };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
