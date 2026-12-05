// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-stalwart-client/src/mail-access.test.ts
// Responsibility:   Implements mail-access.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { StalwartAdminClient } from './client.js';
import { downloadPathTemplate } from './transport.js';

type Call = [string, Record<string, unknown>, string];

interface Double {
  requests: { url: string; body: { methodCalls?: Call[] } | null }[];
  admin: StalwartAdminClient;
}

/** JMAP double: answers by method name from `answers`, and serves blobs from `blobs` by blob id. */
function server(
  answers: Record<string, (args: Record<string, unknown>) => Record<string, unknown>>,
  blobs: Record<string, Uint8Array | number> = {},
  downloadUrl = 'https://mail.example.com/jmap/download/{accountId}/{blobId}/{name}?accept={type}',
): Double {
  const requests: Double['requests'] = [];
  const fetchDouble: typeof fetch = (input, init) => {
    const url = String(input);
    const body = init?.body ? (JSON.parse(String(init.body)) as { methodCalls?: Call[] }) : null;
    requests.push({ url, body });
    if (url.endsWith('/jmap/session')) {
      return Promise.resolve(Response.json({ apiUrl: 'https://mail.example.com/jmap/', downloadUrl }));
    }
    const blob = Object.entries(blobs).find(([id]) => url.includes(`/${id}/`));
    if (blob) {
      const data = typeof blob[1] === 'number' ? new Uint8Array(blob[1]) : blob[1];
      return Promise.resolve(new Response(data));
    }
    if (url.includes('/download/')) return Promise.resolve(new Response('', { status: 404 }));
    const methodResponses = (body?.methodCalls ?? []).map(([method, args, tag]) => {
      const answer = answers[method];
      return [method, answer ? answer(args) : {}, tag];
    });
    return Promise.resolve(Response.json({ methodResponses }));
  };
  const admin = new StalwartAdminClient({
    baseUrl: 'http://127.0.0.1:12080',
    auth: { type: 'bearer', token: 't' },
    fetch: fetchDouble,
  });
  return { requests, admin };
}

describe('attached messages of report mailboxes', () => {
  it('asks for unprocessed messages with attachments and describes the attachments', async () => {
    const { admin, requests } = server({
      'Email/get': () => ({
        list: [
          {
            id: 'e1',
            receivedAt: '2026-10-01T00:00:00Z',
            subject: 'Report Domain: example.org',
            attachments: [
              { blobId: 'b1', name: 'report.xml.gz', type: 'application/gzip', size: 120 },
              { blobId: 'b2' },
            ],
          },
          { id: 'e2', attachments: 'broken' },
        ],
      }),
    });
    const emails = await admin.attachedEmailsWithout('a1', '$processed', 20);
    expect(emails).toEqual([
      {
        id: 'e1',
        receivedAt: '2026-10-01T00:00:00Z',
        subject: 'Report Domain: example.org',
        attachments: [
          { blobId: 'b1', name: 'report.xml.gz', type: 'application/gzip', size: 120 },
          { blobId: 'b2', name: 'attachment', type: 'application/octet-stream', size: 0 },
        ],
      },
      { id: 'e2', receivedAt: '', subject: '', attachments: [] },
    ]);
    const query = requests.at(-1)?.body?.methodCalls?.[0];
    expect(query?.[1]).toMatchObject({
      accountId: 'a1',
      filter: { hasAttachment: true, notKeyword: '$processed' },
      limit: 20,
    });
  });

  it('answers an empty list when the server returns none', async () => {
    const { admin } = server({});
    expect(await admin.attachedEmailsWithout('a1', '$processed', 5)).toEqual([]);
  });

  it('marks messages as processed with one keyword update', async () => {
    const { admin, requests } = server({ 'Email/set': () => ({}) });
    await admin.addKeyword('a1', [], '$processed');
    expect(requests).toHaveLength(0);
    await admin.addKeyword('a1', ['e1', 'e2'], '$processed');
    const call = requests.at(-1)?.body?.methodCalls?.[0];
    expect(call?.[0]).toBe('Email/set');
    expect(call?.[1]).toEqual({
      accountId: 'a1',
      update: { e1: { 'keywords/$processed': true }, e2: { 'keywords/$processed': true } },
    });
  });

  it('reports a message the server refused to mark', async () => {
    const { admin } = server({
      'Email/set': () => ({ notUpdated: { e1: { type: 'forbidden', description: 'no' } } }),
    });
    await expect(admin.addKeyword('a1', ['e1'], '$processed')).rejects.toThrow('Could not mark message e1');
  });
});

describe('blob download', () => {
  const blob = { blobId: 'b1', name: 'raport 1.xml', type: 'application/xml' };

  it('fills the session template and returns the bytes', async () => {
    const { admin, requests } = server({}, { b1: new TextEncoder().encode('<feedback/>') });
    const data = await admin.downloadBlob('a 1', blob, 1024);
    expect(data.toString()).toBe('<feedback/>');
    expect(requests.at(-1)?.url).toBe(
      'http://127.0.0.1:12080/jmap/download/a%201/b1/raport%201.xml?accept=application%2Fxml',
    );
  });

  it('uses the default template when the session has no usable download URL', async () => {
    const { admin, requests } = server({}, { b1: new Uint8Array([1, 2, 3]) }, 'not-a-path');
    expect((await admin.downloadBlob('a1', blob, 10)).length).toBe(3);
    expect(requests.at(-1)?.url).toContain('/jmap/download/a1/b1/');
  });

  it('refuses a blob above the limit and a missing blob', async () => {
    const { admin } = server({}, { b1: 2048 });
    await expect(admin.downloadBlob('a1', blob, 1024)).rejects.toMatchObject({
      type: 'tooLarge',
      status: 413,
    });
    await expect(admin.downloadBlob('a1', { ...blob, blobId: 'zzz' }, 1024)).rejects.toMatchObject({
      type: 'http',
    });
  });

  it('keeps only the path and query of the advertised template', () => {
    expect(downloadPathTemplate('https://mail.example.com/jmap/download/{accountId}/{blobId}/{name}')).toBe(
      '/jmap/download/{accountId}/{blobId}/{name}',
    );
    expect(downloadPathTemplate('/dl/{blobId}')).toBe('/dl/{blobId}');
    expect(downloadPathTemplate('???')).toBe('/jmap/download/{accountId}/{blobId}/{name}?accept={type}');
  });
});

describe('mailbox export', () => {
  it('builds folder paths from parents, tolerating unknown parents', async () => {
    const { admin } = server({
      'Mailbox/get': () => ({
        list: [
          { id: 'i', name: 'Inbox', parentId: null },
          { id: 'p', name: 'Projekty', parentId: 'i' },
          { id: 'q', name: 'Q4', parentId: 'p' },
          { id: 'x', name: 'Osierocony', parentId: 'missing' },
        ],
      }),
    });
    const paths = await admin.folderPaths('a1');
    expect(Object.fromEntries(paths)).toEqual({
      i: 'Inbox',
      p: 'Inbox/Projekty',
      q: 'Inbox/Projekty/Q4',
      x: 'Osierocony',
    });
  });

  it('pages through messages oldest first with their folders and keywords', async () => {
    const { admin, requests } = server({
      'Email/query': () => ({ ids: ['e1'], total: 7 }),
      'Email/get': () => ({
        list: [
          {
            id: 'e1',
            blobId: 'b1',
            receivedAt: '2026-10-01T00:00:00Z',
            mailboxIds: { i: true },
            keywords: { $seen: true },
          },
        ],
      }),
    });
    const page = await admin.emailPage('a1', 5, 1);
    expect(page).toEqual({
      total: 7,
      emails: [
        {
          id: 'e1',
          blobId: 'b1',
          receivedAt: '2026-10-01T00:00:00Z',
          mailboxIds: ['i'],
          keywords: ['$seen'],
        },
      ],
    });
    expect(requests.at(-1)?.body?.methodCalls?.[0]?.[1]).toMatchObject({
      position: 5,
      limit: 1,
      calculateTotal: true,
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
