// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/gmail-provider.test.ts
// Responsibility:   Implements gmail-provider.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { GmailProvider } from './gmail-provider.js';

interface Call {
  method: string;
  url: string;
  body: unknown;
  authorization: string | undefined;
}

function server(routes: Record<string, (call: Call) => Response>) {
  const calls: Call[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const call: Call = {
      method: init?.method ?? 'GET',
      url,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      authorization: (init?.headers as Record<string, string> | undefined)?.['authorization'],
    };
    calls.push(call);
    const route = Object.entries(routes).find(([key]) => `${call.method} ${url}`.startsWith(key));
    return route ? route[1](call) : new Response('', { status: 404 });
  }) as typeof fetch;
  return { calls, provider: new GmailProvider(async () => 'token', fetchImpl) };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

const metadata = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  labelIds: ['INBOX', 'UNREAD'],
  snippet: `Fragment ${id}`,
  internalDate: '1790000000000',
  payload: {
    headers: [
      { name: 'From', value: 'Ala Kowalska <ala@example.pl>' },
      { name: 'To', value: 'jan@gmail.com' },
      { name: 'Subject', value: `Temat ${id}` },
    ],
  },
  ...extra,
});

describe('GmailProvider', () => {
  it('lists system labels with counts and user labels', async () => {
    const { provider, calls } = server({
      [`GET ${BASE}/labels`]: (call) =>
        call.url.endsWith('/labels')
          ? json({
              labels: [
                { id: 'Label_1', name: 'Faktury', type: 'user' },
                { id: 'INBOX', name: 'INBOX', type: 'system' },
              ],
            })
          : json({ id: 'x', messagesTotal: 12, messagesUnread: 3 }),
    });
    const folders = await provider.folders();
    expect(folders[0]).toEqual({ id: 'INBOX', name: 'Inbox', role: 'inbox', unread: 3, total: 12 });
    expect(folders.map((folder) => folder.role)).toEqual(['inbox', 'sent', 'drafts', 'trash', 'junk', null]);
    expect(folders.at(-1)).toMatchObject({ id: 'Label_1', name: 'Faktury' });
    expect(calls.every((call) => call.authorization === 'Bearer token')).toBe(true);
  });

  it('pages through messages and maps metadata', async () => {
    const { provider, calls } = server({
      [`GET ${BASE}/messages?`]: () =>
        json({ messages: [{ id: 'm1' }, { id: 'm2' }], nextPageToken: 'next' }),
      [`GET ${BASE}/messages/m1`]: () => json(metadata('m1')),
      [`GET ${BASE}/messages/m2`]: () => json(metadata('m2', { labelIds: ['INBOX', 'STARRED'] })),
    });
    const page = await provider.messages({
      folderId: 'INBOX',
      limit: 2,
      unreadOnly: true,
      search: 'faktura',
      cursor: 'p1',
    });
    const list = new URL(calls[0]!.url);
    expect(list.searchParams.get('labelIds')).toBe('INBOX');
    expect(list.searchParams.get('q')).toBe('is:unread faktura');
    expect(list.searchParams.get('pageToken')).toBe('p1');
    expect(page.next).toBe('next');
    expect(page.items[0]).toMatchObject({
      id: 'm1',
      subject: 'Temat m1',
      from: { name: 'Ala Kowalska', email: 'ala@example.pl' },
      to: [{ email: 'jan@gmail.com' }],
      unread: true,
      flagged: false,
      snippet: 'Fragment m1',
    });
    expect(page.items[0]?.receivedAt).toBe(new Date(1790000000000).toISOString());
    expect(page.items[1]).toMatchObject({ unread: false, flagged: true });
  });

  it('includes trash and spam when asked for them and ends the listing', async () => {
    const { provider, calls } = server({ [`GET ${BASE}/messages?`]: () => json({}) });
    expect(await provider.messages({ folderId: 'TRASH', limit: 5 })).toEqual({ items: [], next: null });
    expect(new URL(calls[0]!.url).searchParams.get('includeSpamTrash')).toBe('true');
  });

  it('reads a full message with bodies and attachments', async () => {
    const { provider } = server({
      [`GET ${BASE}/messages/m1`]: () =>
        json(
          metadata('m1', {
            payload: {
              headers: [
                { name: 'From', value: 'ala@example.pl' },
                { name: 'Cc', value: 'ewa@example.pl' },
                { name: 'Message-ID', value: '<id@example.pl>' },
              ],
              parts: [
                {
                  mimeType: 'multipart/alternative',
                  parts: [
                    { mimeType: 'text/plain', body: { data: Buffer.from('Cześć').toString('base64url') } },
                    {
                      mimeType: 'text/html',
                      body: { data: Buffer.from('<p>Cześć</p>').toString('base64url') },
                    },
                  ],
                },
                {
                  mimeType: 'application/pdf',
                  filename: 'umowa.pdf',
                  body: { size: 2048, attachmentId: 'a' },
                },
              ],
            },
          }),
        ),
    });
    const message = await provider.message('INBOX', 'm1');
    expect(message).toMatchObject({
      text: 'Cześć',
      html: '<p>Cześć</p>',
      cc: [{ email: 'ewa@example.pl' }],
      messageId: '<id@example.pl>',
      hasAttachments: true,
      attachments: [{ name: 'umowa.pdf', contentType: 'application/pdf', size: 2048 }],
    });
  });

  it('derives text from HTML when there is no plain part', async () => {
    const { provider } = server({
      [`GET ${BASE}/messages/m1`]: () =>
        json({
          id: 'm1',
          payload: {
            mimeType: 'text/html',
            body: { data: Buffer.from('<p>Tylko html</p>').toString('base64url') },
          },
        }),
    });
    const message = await provider.message('INBOX', 'm1');
    expect(message.text).toBe('Tylko html');
    expect(message.messageId).toBeNull();
  });

  it('changes labels in one batch and trashes one by one', async () => {
    const { provider, calls } = server({
      [`POST ${BASE}/messages/batchModify`]: () => new Response(null, { status: 204 }),
      [`POST ${BASE}/messages/m1/trash`]: () => json({}),
    });
    await provider.act('INBOX', ['m1', 'm2'], { type: 'mark-read' });
    await provider.act('INBOX', ['m1'], { type: 'mark-unread' });
    await provider.act('INBOX', ['m1'], { type: 'flag' });
    await provider.act('INBOX', ['m1'], { type: 'unflag' });
    await provider.act('INBOX', ['m1'], { type: 'archive' });
    await provider.act('INBOX', ['m1'], { type: 'move', folderId: 'Label_1' });
    await provider.act('INBOX', ['m1'], { type: 'trash' });
    await provider.act('INBOX', [], { type: 'trash' });
    expect(calls[0]?.body).toEqual({ ids: ['m1', 'm2'], removeLabelIds: ['UNREAD'] });
    expect(calls[1]?.body).toEqual({ ids: ['m1'], addLabelIds: ['UNREAD'] });
    expect(calls[2]?.body).toEqual({ ids: ['m1'], addLabelIds: ['STARRED'] });
    expect(calls[3]?.body).toEqual({ ids: ['m1'], removeLabelIds: ['STARRED'] });
    expect(calls[4]?.body).toEqual({ ids: ['m1'], removeLabelIds: ['INBOX'] });
    expect(calls[5]?.body).toEqual({ ids: ['m1'], addLabelIds: ['Label_1'], removeLabelIds: ['INBOX'] });
    expect(calls[6]?.url).toBe(`${BASE}/messages/m1/trash`);
    expect(calls).toHaveLength(7);
  });

  it('sends a raw RFC 5322 message encoded as base64url', async () => {
    const { provider, calls } = server({ [`POST ${BASE}/messages/send`]: () => json({ id: 'sent' }) });
    await provider.send({
      from: { email: 'ala@gmail.com' },
      to: [{ email: 'jan@example.com' }],
      cc: [],
      bcc: [],
      subject: 'Cześć',
      text: 'Treść',
    });
    const raw = Buffer.from((calls[0]!.body as { raw: string }).raw, 'base64url').toString('utf8');
    expect(raw).toContain('To: jan@example.com');
    // Text outside ASCII goes quoted-printable; decoded, the body is the text that was written.
    expect(raw).toContain('Content-Transfer-Encoding: quoted-printable');
    const body = raw.slice(raw.indexOf('\r\n\r\n') + 4).replace(/=\r?\n/g, '');
    const bytes = body.replace(/=([0-9A-F]{2})/g, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    );
    expect(Buffer.from(bytes, 'latin1').toString('utf8')).toContain('Treść');
  });

  it('maps provider failures to connector errors', async () => {
    for (const [status, code] of [
      [401, 'auth'],
      [403, 'auth'],
      [404, 'not-found'],
      [429, 'rate-limited'],
      [503, 'unreachable'],
      [400, 'protocol'],
    ] as const) {
      const { provider } = server({ [`GET ${BASE}/labels`]: () => new Response('', { status }) });
      await expect(provider.folders()).rejects.toMatchObject({ code });
    }
  });

  it('tells a request limit from withdrawn access in a 403 by its reason', async () => {
    const limited = server({
      [`GET ${BASE}/labels`]: () => json({ error: { errors: [{ reason: 'userRateLimitExceeded' }] } }, 403),
    });
    await expect(limited.provider.folders()).rejects.toMatchObject({ code: 'rate-limited' });
    const denied = server({
      [`GET ${BASE}/labels`]: () => json({ error: { errors: [{ reason: 'insufficientPermissions' }] } }, 403),
    });
    await expect(denied.provider.folders()).rejects.toMatchObject({ code: 'auth' });
  });

  it('refreshes the access token once after a 401 and repeats the call', async () => {
    const tokens: (boolean | undefined)[] = [];
    let refused = 0;
    const fetchImpl = (async (_input: string | URL | Request, init?: RequestInit) => {
      const authorization = (init?.headers as Record<string, string>)['authorization'];
      if (authorization === 'Bearer fresh') return json({ labels: [] });
      refused += 1;
      return new Response('', { status: 401 });
    }) as typeof fetch;
    // Like the credential store: the token stays the one last obtained until a refresh is asked for.
    let current = 'stale';
    const provider = new GmailProvider((refresh) => {
      tokens.push(refresh);
      if (refresh) current = 'fresh';
      return Promise.resolve(current);
    }, fetchImpl);
    // The folders are the list of labels and then each system label: one refusal, one refresh, the rest fresh.
    await provider.folders();
    expect(refused).toBe(1);
    expect(tokens.filter((refresh) => refresh === true)).toHaveLength(1);
    expect(tokens.slice(0, 2)).toEqual([undefined, true]);
    const rejected = new GmailProvider(
      () => Promise.resolve('stale'),
      () => Promise.resolve(new Response('', { status: 401 })),
    );
    await expect(rejected.folders()).rejects.toMatchObject({ code: 'auth' });
  });

  it('rejects an empty answer where data is required and closes quietly', async () => {
    const { provider } = server({ [`GET ${BASE}/labels`]: () => new Response(null, { status: 204 }) });
    await expect(provider.folders()).rejects.toMatchObject({ code: 'protocol' });
    await expect(provider.close()).resolves.toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
