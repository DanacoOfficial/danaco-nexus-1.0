// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/graph-provider-sparse-answers.test.ts
// Responsibility:   Implements graph-provider-sparse-answers.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { GraphProvider } from './graph-provider.js';

const BASE = 'https://graph.microsoft.com/v1.0/me';

/** A Graph double that answers by the start of `METHOD url` (URL decoded), and 404 for the rest. */
function server(routes: Record<string, () => Response>) {
  const urls: string[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = decodeURIComponent(String(input));
    urls.push(url);
    const route = Object.entries(routes).find(([key]) => `${init?.method ?? 'GET'} ${url}`.startsWith(key));
    return route ? route[1]() : new Response('', { status: 404 });
  }) as typeof fetch;
  return { urls, provider: new GraphProvider(async () => 'token', fetchImpl) };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('GraphProvider with answers that leave fields out', () => {
  it('counts a folder without item counts as empty', async () => {
    const { provider } = server({
      [`GET ${BASE}/mailFolders/inbox`]: () => json({ id: 'AAA', displayName: 'Inbox' }),
      [`GET ${BASE}/mailFolders?`]: () => json({ value: [{ id: 'BBB', displayName: 'Projekty' }] }),
    });
    expect(await provider.folders()).toEqual([
      { id: 'AAA', name: 'Inbox', role: 'inbox', unread: 0, total: 0 },
      { id: 'BBB', name: 'Projekty', role: null, unread: 0, total: 0 },
    ]);
  });

  it('reports an empty answer to a required call as a protocol failure', async () => {
    const { provider } = server({
      [`GET ${BASE}/mailFolders/inbox`]: () => new Response(null, { status: 204 }),
    });
    await expect(provider.folders()).rejects.toMatchObject({ code: 'protocol' });
  });

  it('lists a folder without the unread condition when only the date filter is wanted', async () => {
    const { provider, urls } = server({
      [`GET ${BASE}/mailFolders/AAA/messages`]: () => json({ value: [] }),
    });
    expect(await provider.messages({ folderId: 'AAA', limit: 3 })).toEqual({ items: [], next: null });
    expect(urls[0]).toMatch(/\$filter=receivedDateTime ge 1900-01-01T00:00:00Z$/);
  });

  it('fills in defaults for a message that has only an identifier', async () => {
    const { provider } = server({
      [`GET ${BASE}/mailFolders/AAA/messages`]: () => json({ value: [{ id: 'bare' }] }),
    });
    const page = await provider.messages({ folderId: 'AAA', limit: 1 });
    expect(page.items).toEqual([
      {
        id: 'bare',
        folderId: 'AAA',
        subject: '',
        from: null,
        to: [],
        receivedAt: '1970-01-01T00:00:00.000Z',
        snippet: '',
        unread: false,
        flagged: false,
        hasAttachments: false,
      },
    ]);
  });

  it('drops senders and recipients without an address and shows the address alone for a bare name', async () => {
    const { provider } = server({
      [`GET ${BASE}/mailFolders/AAA/messages`]: () =>
        json({
          value: [
            {
              id: 'm1',
              from: { emailAddress: { name: 'Nobody' } },
              toRecipients: [
                { emailAddress: { address: 'jan@contoso.com' } },
                {},
                { emailAddress: { name: 'Ala', address: 'ala@contoso.com' } },
              ],
            },
          ],
        }),
    });
    const [item] = (await provider.messages({ folderId: 'AAA', limit: 1 })).items;
    expect(item?.from).toBeNull();
    expect(item?.to).toEqual([{ email: 'jan@contoso.com' }, { name: 'Ala', email: 'ala@contoso.com' }]);
  });

  it('reads a message that has no body, no preview and no copy recipients', async () => {
    const { provider } = server({
      [`GET ${BASE}/messages/bare?`]: () => json({ id: 'bare' }),
    });
    expect(await provider.message('AAA', 'bare')).toMatchObject({
      id: 'bare',
      text: '',
      html: null,
      snippet: '',
      cc: [],
      messageId: null,
      attachments: [],
    });
  });

  it('derives the snippet from the body when Graph sent no preview', async () => {
    const { provider } = server({
      [`GET ${BASE}/messages/m1?`]: () =>
        json({ id: 'm1', body: { contentType: 'HTML', content: '<p>Dzień dobry</p>' } }),
    });
    expect(await provider.message('AAA', 'm1')).toMatchObject({
      snippet: 'Dzień dobry',
      text: 'Dzień dobry',
      html: '<p>Dzień dobry</p>',
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
