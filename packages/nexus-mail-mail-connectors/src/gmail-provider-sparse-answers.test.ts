// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/gmail-provider-sparse-answers.test.ts
// Responsibility:   Implements gmail-provider-sparse-answers.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { GmailProvider } from './gmail-provider.js';

const BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

/** A Gmail double that answers by the start of `METHOD url`, and 404 for the rest. */
function provider(routes: Record<string, () => Response>) {
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${String(input)}`;
    const route = Object.entries(routes).find(([prefix]) => key.startsWith(prefix));
    return route ? route[1]() : new Response('', { status: 404 });
  }) as typeof fetch;
  return new GmailProvider(async () => 'token', fetchImpl);
}

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const encode = (value: string) => Buffer.from(value, 'utf8').toString('base64url');

describe('GmailProvider with answers that leave fields out', () => {
  it('lists only the system labels when the account has no label list', async () => {
    const gmail = provider({
      [`GET ${BASE}/labels/`]: () => json({ id: 'x' }),
      [`GET ${BASE}/labels`]: () => json({}),
    });
    const folders = await gmail.folders();
    expect(folders.map((folder) => folder.role)).toEqual(['inbox', 'sent', 'drafts', 'trash', 'junk']);
    expect(folders.every((folder) => folder.unread === 0 && folder.total === 0)).toBe(true);
  });

  it('describes an attachment that has no type and no size', async () => {
    const gmail = provider({
      [`GET ${BASE}/messages/m1?format=full`]: () =>
        json({
          id: 'm1',
          payload: {
            parts: [
              { filename: 'umowa.bin' },
              { filename: 'plan.pdf', mimeType: 'application/pdf', body: { size: 12 } },
            ],
          },
        }),
    });
    const detail = await gmail.message('INBOX', 'm1');
    expect(detail.attachments).toEqual([
      { name: 'umowa.bin', contentType: 'application/octet-stream', size: 0 },
      { name: 'plan.pdf', contentType: 'application/pdf', size: 12 },
    ]);
    expect(detail).toMatchObject({ hasAttachments: true, text: '', html: null, messageId: null });
  });

  it('reads a message that has no payload at all', async () => {
    const gmail = provider({ [`GET ${BASE}/messages/m1?format=full`]: () => json({ id: 'm1' }) });
    expect(await gmail.message('INBOX', 'm1')).toMatchObject({
      id: 'm1',
      subject: '',
      from: null,
      to: [],
      cc: [],
      snippet: '',
      text: '',
      attachments: [],
      receivedAt: '1970-01-01T00:00:00.000Z',
      unread: false,
      flagged: false,
    });
  });

  it('derives the text from the HTML body when there is no plain text part', async () => {
    const gmail = provider({
      [`GET ${BASE}/messages/m1?format=full`]: () =>
        json({
          id: 'm1',
          payload: { mimeType: 'text/html', body: { data: encode('<p>Dzień dobry</p>') } },
        }),
    });
    expect(await gmail.message('INBOX', 'm1')).toMatchObject({
      text: 'Dzień dobry',
      html: '<p>Dzień dobry</p>',
      snippet: 'Dzień dobry',
    });
  });

  it('keeps the first plain text part when a second one follows', async () => {
    const gmail = provider({
      [`GET ${BASE}/messages/m1?format=full`]: () =>
        json({
          id: 'm1',
          payload: {
            parts: [
              { mimeType: 'text/plain', body: { data: encode('pierwszy') } },
              { mimeType: 'text/plain', body: { data: encode('drugi') } },
            ],
          },
        }),
    });
    expect((await gmail.message('INBOX', 'm1')).text).toBe('pierwszy');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
