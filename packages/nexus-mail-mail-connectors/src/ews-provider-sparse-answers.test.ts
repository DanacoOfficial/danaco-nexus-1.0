// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/ews-provider-sparse-answers.test.ts
// Responsibility:   Implements ews-provider-sparse-answers.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EwsProvider } from './ews-provider.js';

const NS =
  'xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:m="http://schemas.microsoft.com/exchange/services/2006/messages" xmlns:t="http://schemas.microsoft.com/exchange/services/2006/types"';

const envelope = (body: string) =>
  `<?xml version="1.0"?><soap:Envelope ${NS}><soap:Body>${body}</soap:Body></soap:Envelope>`;

const success = (operation: string, content: string) =>
  envelope(
    `<m:${operation}Response><m:ResponseMessages><m:${operation}ResponseMessage ResponseClass="Success"><m:ResponseCode>NoError</m:ResponseCode>${content}</m:${operation}ResponseMessage></m:ResponseMessages></m:${operation}Response>`,
  );

const xml = (status: number, text: string) =>
  new Response(text, { status, headers: { 'content-type': 'text/xml' } });

const publicLookup = async () => ['93.184.216.34'];

function provider(answer: (operation: string) => Response) {
  const route = (async (_input: string | URL | Request, init?: RequestInit) =>
    answer(/<m:(\w+)[ >]/.exec(String(init?.body))?.[1] ?? '')) as typeof fetch;
  return new EwsProvider({
    settings: { url: 'https://mail.contoso.pl/EWS/Exchange.asmx', email: 'ala@contoso.pl' },
    credentials: { kind: 'password', username: 'CONTOSO\\ala', password: 'tajne' },
    fetch: route,
    lookup: publicLookup,
  });
}

const folderXml = (id: string | null, name: string, counts = true) =>
  `<t:Folder>${id === null ? '' : `<t:FolderId Id="${id}"/>`}<t:DisplayName>${name}</t:DisplayName>${counts ? '<t:TotalCount>4</t:TotalCount><t:UnreadCount>1</t:UnreadCount>' : ''}</t:Folder>`;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('EwsProvider with answers that leave fields out', () => {
  it('uses the global fetch when none is injected', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', (input: string | URL | Request) => {
      calls.push(String(input));
      return Promise.resolve(xml(200, success('GetFolder', '<m:Folders/>')));
    });
    const ews = new EwsProvider({
      settings: { url: 'https://mail.contoso.pl/EWS/Exchange.asmx', email: 'ala@contoso.pl' },
      credentials: { kind: 'password', username: 'ala', password: 'tajne' },
      lookup: publicLookup,
    });
    await ews.verify();
    expect(calls).toEqual(['https://mail.contoso.pl/EWS/Exchange.asmx']);
  });

  it('tells a request limit from withdrawn access in a 403 answer', async () => {
    const limited = provider(() => xml(403, 'ErrorQuotaExceeded: too many calls'));
    await expect(limited.verify()).rejects.toMatchObject({ code: 'rate-limited' });
    const denied = provider(() => xml(403, 'Forbidden'));
    await expect(denied.verify()).rejects.toMatchObject({ code: 'auth' });
    const gone = provider(() => xml(502, 'Bad gateway'));
    await expect(gone.verify()).rejects.toMatchObject({ code: 'unreachable' });
  });

  it('keeps folders without an identifier or counts and gives roles only to the distinguished ones', async () => {
    const ews = provider((operation) =>
      xml(
        200,
        operation === 'GetFolder'
          ? success(
              'GetFolder',
              `<m:Folders>${folderXml(null, 'No id', false)}${folderXml('S', 'Sent')}${folderXml('D', 'Drafts')}${folderXml('T', 'Trash')}${folderXml('J', 'Junk')}${folderXml('X', 'Extra', false)}</m:Folders>`,
            )
          : success(
              'FindFolder',
              `<m:RootFolder><t:Folders>${folderXml(null, 'Ignored')}${folderXml('Q', 'Bare', false)}</t:Folders></m:RootFolder>`,
            ),
      ),
    );
    expect(await ews.folders()).toEqual([
      { id: '', name: 'No id', role: 'inbox', unread: 0, total: 0 },
      { id: 'S', name: 'Sent', role: 'sent', unread: 1, total: 4 },
      { id: 'D', name: 'Drafts', role: 'drafts', unread: 1, total: 4 },
      { id: 'T', name: 'Trash', role: 'trash', unread: 1, total: 4 },
      { id: 'J', name: 'Junk', role: 'junk', unread: 1, total: 4 },
      { id: 'X', name: 'Extra', role: null, unread: 0, total: 0 },
      { id: 'Q', name: 'Bare', role: null, unread: 0, total: 0 },
    ]);
  });

  it('fills in defaults for a listed message with no fields and skips people without an address', async () => {
    const ews = provider(() =>
      xml(
        200,
        success(
          'FindItem',
          '<m:RootFolder IncludesLastItemInRange="true"><t:Items><t:Message>' +
            '<t:From><t:Mailbox><t:Name>Nobody</t:Name></t:Mailbox></t:From>' +
            '<t:ToRecipients><t:Mailbox><t:Name>Nobody</t:Name></t:Mailbox><t:Mailbox><t:EmailAddress>jan@contoso.pl</t:EmailAddress></t:Mailbox></t:ToRecipients>' +
            '</t:Message></t:Items></m:RootFolder>',
        ),
      ),
    );
    const page = await ews.messages({ folderId: 'I', limit: 5 });
    expect(page.next).toBeNull();
    expect(page.items).toEqual([
      {
        id: '',
        folderId: 'I',
        subject: '',
        from: null,
        to: [{ email: 'jan@contoso.pl' }],
        receivedAt: '1970-01-01T00:00:00.000Z',
        snippet: '',
        unread: false,
        flagged: false,
        hasAttachments: false,
      },
    ]);
  });

  it('reads a message without a body and describes attachments that lack their details', async () => {
    const ews = provider(() =>
      xml(
        200,
        success(
          'GetItem',
          '<m:Items><t:Message><t:Attachments><t:FileAttachment><t:Name>plan.pdf</t:Name></t:FileAttachment></t:Attachments></t:Message></m:Items>',
        ),
      ),
    );
    expect(await ews.message('I', 'm1')).toMatchObject({
      text: '',
      html: null,
      snippet: '',
      messageId: null,
      cc: [],
      attachments: [{ name: 'plan.pdf', contentType: 'application/octet-stream', size: 0 }],
    });
  });

  it('derives the snippet from the text when the server sent no preview', async () => {
    const ews = provider(() =>
      xml(
        200,
        success(
          'GetItem',
          '<m:Items><t:Message><t:Body BodyType="Text">Dzień dobry, zapraszam na spotkanie.</t:Body></t:Message></m:Items>',
        ),
      ),
    );
    expect(await ews.message('I', 'm1')).toMatchObject({
      snippet: 'Dzień dobry, zapraszam na spotkanie.',
      text: 'Dzień dobry, zapraszam na spotkanie.',
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
