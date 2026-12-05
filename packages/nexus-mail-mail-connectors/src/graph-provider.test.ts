// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/graph-provider.test.ts
// Responsibility:   Implements graph-provider.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { GraphProvider } from './graph-provider.js';

interface Call {
  method: string;
  url: string;
  body: unknown;
  headers: Record<string, string>;
}

function server(routes: Record<string, (call: Call) => Response>) {
  const calls: Call[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = decodeURIComponent(String(input));
    const call: Call = {
      method: init?.method ?? 'GET',
      url,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      headers: (init?.headers ?? {}) as Record<string, string>,
    };
    calls.push(call);
    const route = Object.entries(routes).find(([key]) => `${call.method} ${url}`.startsWith(key));
    return route ? route[1](call) : new Response('', { status: 404 });
  }) as typeof fetch;
  return { calls, provider: new GraphProvider(async () => 'token', fetchImpl) };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const BASE = 'https://graph.microsoft.com/v1.0/me';

const message = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  subject: `Temat ${id}`,
  from: { emailAddress: { name: 'Ala Kowalska', address: 'ala@contoso.com' } },
  toRecipients: [{ emailAddress: { name: 'jan@contoso.com', address: 'jan@contoso.com' } }],
  receivedDateTime: '2026-10-11T08:00:00Z',
  bodyPreview: 'Podgląd',
  isRead: false,
  flag: { flagStatus: 'flagged' },
  hasAttachments: false,
  ...extra,
});

describe('GraphProvider', () => {
  it('skips well-known folders the mailbox lacks and lists the others once', async () => {
    const { provider } = server({
      [`GET ${BASE}/mailFolders/inbox`]: () =>
        json({ id: 'AAA', displayName: 'Skrzynka odbiorcza', totalItemCount: 9, unreadItemCount: 2 }),
      [`GET ${BASE}/mailFolders/sentitems`]: () =>
        json({ id: 'BBB', displayName: 'Wysłane', totalItemCount: 1, unreadItemCount: 0 }),
      [`GET ${BASE}/mailFolders?`]: () =>
        json({
          value: [
            { id: 'AAA', displayName: 'Skrzynka odbiorcza' },
            { id: 'CCC', displayName: 'Projekty', totalItemCount: 4 },
          ],
        }),
    });
    expect(await provider.folders()).toEqual([
      { id: 'AAA', name: 'Skrzynka odbiorcza', role: 'inbox', unread: 2, total: 9 },
      { id: 'BBB', name: 'Wysłane', role: 'sent', unread: 0, total: 1 },
      { id: 'CCC', name: 'Projekty', role: null, unread: 0, total: 4 },
    ]);
  });

  it('fails when a well-known folder cannot be read for another reason', async () => {
    const { provider } = server({
      [`GET ${BASE}/mailFolders/inbox`]: () => new Response('', { status: 500 }),
    });
    await expect(provider.folders()).rejects.toMatchObject({ code: 'unreachable' });
  });

  it('lists folders when only some well-known folders exist', async () => {
    const found = (id: string, name: string) => () =>
      json({ id, displayName: name, totalItemCount: 1, unreadItemCount: 1 });
    const { provider } = server({
      [`GET ${BASE}/mailFolders/inbox`]: found('AAA', 'Inbox'),
      [`GET ${BASE}/mailFolders/sentitems`]: found('BBB', 'Sent'),
      [`GET ${BASE}/mailFolders/drafts`]: found('DDD', 'Drafts'),
      [`GET ${BASE}/mailFolders/deleteditems`]: found('EEE', 'Deleted'),
      [`GET ${BASE}/mailFolders/junkemail`]: found('FFF', 'Junk'),
      [`GET ${BASE}/mailFolders?`]: () =>
        json({
          value: [
            { id: 'AAA', displayName: 'Inbox' },
            { id: 'CCC', displayName: 'Projekty' },
          ],
        }),
    });
    const folders = await provider.folders();
    expect(folders.map((folder) => [folder.id, folder.role])).toEqual([
      ['AAA', 'inbox'],
      ['BBB', 'sent'],
      ['DDD', 'drafts'],
      ['EEE', 'trash'],
      ['FFF', 'junk'],
      ['CCC', null],
    ]);
  });

  it('orders by date with a filter that keeps the sort valid and follows the next link', async () => {
    const { provider, calls } = server({
      [`GET ${BASE}/mailFolders/AAA/messages?$skiptoken`]: () =>
        json({ value: [message('m2', { isRead: true, flag: {} })] }),
      [`GET ${BASE}/mailFolders/AAA/messages`]: () =>
        json({
          value: [message('m1')],
          '@odata.nextLink': `${BASE}/mailFolders/AAA/messages?$skiptoken=abc`,
        }),
    });
    const first = await provider.messages({ folderId: 'AAA', limit: 10, unreadOnly: true });
    expect(calls[0]?.url).toContain('$orderby=receivedDateTime desc');
    expect(calls[0]?.url).toContain('$filter=receivedDateTime ge 1900-01-01T00:00:00Z and isRead eq false');
    expect(first.items[0]).toMatchObject({
      id: 'm1',
      from: { name: 'Ala Kowalska', email: 'ala@contoso.com' },
      to: [{ email: 'jan@contoso.com' }],
      unread: true,
      flagged: true,
    });
    const second = await provider.messages({ folderId: 'AAA', limit: 10, cursor: first.next! });
    expect(calls[1]?.url).toContain('$skiptoken=abc');
    expect(second).toMatchObject({ next: null, items: [{ id: 'm2', unread: false, flagged: false }] });
  });

  it('searches without ordering and filters unread results itself', async () => {
    const { provider, calls } = server({
      [`GET ${BASE}/mailFolders/AAA/messages`]: () =>
        json({ value: [message('m1'), message('m2', { isRead: true })] }),
    });
    const page = await provider.messages({
      folderId: 'AAA',
      limit: 5,
      search: 'umowa "x"',
      unreadOnly: true,
    });
    expect(calls[0]?.url).toContain('$search="umowa  x "');
    expect(calls[0]?.url).not.toContain('$orderby');
    expect(page.items.map((item) => item.id)).toEqual(['m1']);
  });

  it('refuses a page cursor that points anywhere but Graph', async () => {
    const { provider } = server({});
    const cursor = Buffer.from('https://evil.example/steal', 'utf8').toString('base64url');
    await expect(provider.messages({ folderId: 'AAA', limit: 5, cursor })).rejects.toMatchObject({
      code: 'protocol',
    });
  });

  it('reads HTML bodies, cc and attachments', async () => {
    const { provider, calls } = server({
      [`GET ${BASE}/messages/m1/attachments`]: () =>
        json({ value: [{ name: 'a.pdf', contentType: 'application/pdf', size: 10 }, {}] }),
      [`GET ${BASE}/messages/m1?`]: () =>
        json(
          message('m1', {
            hasAttachments: true,
            ccRecipients: [{ emailAddress: { address: 'ewa@contoso.com' } }],
            internetMessageId: '<id@contoso.com>',
            body: { contentType: 'html', content: '<p>Cześć</p>' },
          }),
        ),
    });
    const detail = await provider.message('AAA', 'm1');
    expect(calls[0]?.headers['prefer']).toContain('html');
    expect(detail).toMatchObject({
      text: 'Cześć',
      html: '<p>Cześć</p>',
      cc: [{ email: 'ewa@contoso.com' }],
      messageId: '<id@contoso.com>',
      attachments: [
        { name: 'a.pdf', contentType: 'application/pdf', size: 10 },
        { name: '', contentType: 'application/octet-stream', size: 0 },
      ],
    });
  });

  it('keeps plain text bodies as they are', async () => {
    const { provider } = server({
      [`GET ${BASE}/messages/m1`]: () =>
        json(message('m1', { body: { contentType: 'text', content: 'Prosty tekst' } })),
    });
    const detail = await provider.message('AAA', 'm1');
    expect(detail).toMatchObject({ text: 'Prosty tekst', html: null, attachments: [] });
  });

  it('patches flags and moves messages', async () => {
    const { provider, calls } = server({
      [`PATCH ${BASE}/messages/m1`]: () => json({}),
      [`POST ${BASE}/messages/m1/move`]: () => json({ id: 'moved' }, 201),
    });
    for (const action of [
      { type: 'mark-read' },
      { type: 'mark-unread' },
      { type: 'flag' },
      { type: 'unflag' },
      { type: 'move', folderId: 'CCC' },
      { type: 'archive' },
      { type: 'trash' },
    ] as const) {
      await provider.act('AAA', ['m1'], action);
    }
    expect(calls.map((call) => call.body)).toEqual([
      { isRead: true },
      { isRead: false },
      { flag: { flagStatus: 'flagged' } },
      { flag: { flagStatus: 'notFlagged' } },
      { destinationId: 'CCC' },
      { destinationId: 'archive' },
      { destinationId: 'deleteditems' },
    ]);
  });

  it('sends through sendMail and keeps a copy in Sent Items', async () => {
    const { provider, calls } = server({
      [`POST ${BASE}/sendMail`]: () => new Response(null, { status: 202 }),
    });
    await provider.send({
      from: { email: 'ala@contoso.com' },
      to: [{ name: 'Jan', email: 'jan@contoso.com' }],
      cc: [{ email: 'ewa@contoso.com' }],
      bcc: [],
      subject: 'Temat',
      text: 'Treść',
      html: '<p>Treść</p>',
    });
    expect(calls[0]?.body).toEqual({
      message: {
        subject: 'Temat',
        body: { contentType: 'HTML', content: '<p>Treść</p>' },
        toRecipients: [{ emailAddress: { address: 'jan@contoso.com', name: 'Jan' } }],
        ccRecipients: [{ emailAddress: { address: 'ewa@contoso.com' } }],
        bccRecipients: [],
      },
      saveToSentItems: true,
    });
    await provider.send({
      from: { email: 'a@b.pl' },
      to: [{ email: 'c@d.pl' }],
      cc: [],
      bcc: [],
      subject: 's',
      text: 't',
    });
    expect((calls[1]?.body as { message: { body: unknown } }).message.body).toEqual({
      contentType: 'Text',
      content: 't',
    });
    await expect(provider.close()).resolves.toBeUndefined();
  });

  it('maps an expired token to an authentication failure', async () => {
    const { provider } = server({ [`GET ${BASE}/messages/m1`]: () => new Response('', { status: 401 }) });
    await expect(provider.message('AAA', 'm1')).rejects.toMatchObject({ code: 'auth' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
