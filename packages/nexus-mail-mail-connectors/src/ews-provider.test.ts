// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/ews-provider.test.ts
// Responsibility:   Implements ews-provider.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { EwsProvider } from './ews-provider.js';

const NS =
  'xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:m="http://schemas.microsoft.com/exchange/services/2006/messages" xmlns:t="http://schemas.microsoft.com/exchange/services/2006/types"';

const envelope = (body: string) =>
  `<?xml version="1.0"?><soap:Envelope ${NS}><soap:Body>${body}</soap:Body></soap:Envelope>`;

const success = (operation: string, content: string) =>
  envelope(
    `<m:${operation}Response><m:ResponseMessages><m:${operation}ResponseMessage ResponseClass="Success"><m:ResponseCode>NoError</m:ResponseCode>${content}</m:${operation}ResponseMessage></m:ResponseMessages></m:${operation}Response>`,
  );

const failure = (operation: string, code: string) =>
  envelope(
    `<m:${operation}Response><m:ResponseMessages><m:${operation}ResponseMessage ResponseClass="Error"><m:MessageText>x</m:MessageText><m:ResponseCode>${code}</m:ResponseCode></m:${operation}ResponseMessage></m:ResponseMessages></m:${operation}Response>`,
  );

const publicLookup = async () => ['93.184.216.34'];

function provider(answer: (operation: string, request: string) => Response) {
  const requests: { url: string; authorization: string; body: string }[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const body = String(init?.body);
    requests.push({
      url: String(input),
      authorization: (init?.headers as Record<string, string>)['authorization'] ?? '',
      body,
    });
    const operation = /<m:(\w+)[ >]/.exec(body)?.[1] ?? '';
    return answer(operation, body);
  }) as typeof fetch;
  return {
    requests,
    ews: new EwsProvider({
      settings: { url: 'https://mail.contoso.pl/EWS/Exchange.asmx', email: 'ala@contoso.pl' },
      credentials: { kind: 'password', username: 'CONTOSO\\ala', password: 'tajne' },
      fetch: fetchImpl,
      lookup: publicLookup,
    }),
  };
}

const xml = (status: number, text: string) =>
  new Response(text, { status, headers: { 'content-type': 'text/xml' } });

const folderXml = (id: string, name: string, total: number, unread: number) =>
  `<t:Folder><t:FolderId Id="${id}" ChangeKey="ck"/><t:DisplayName>${name}</t:DisplayName><t:TotalCount>${total}</t:TotalCount><t:UnreadCount>${unread}</t:UnreadCount></t:Folder>`;

const itemXml = (id: string, extra = '') =>
  `<t:Message><t:ItemId Id="${id}" ChangeKey="ck"/><t:Subject>Temat ${id}</t:Subject><t:DateTimeReceived>2026-10-11T08:00:00Z</t:DateTimeReceived>` +
  `<t:HasAttachments>true</t:HasAttachments><t:IsRead>false</t:IsRead><t:Preview>Podgląd</t:Preview>` +
  `<t:ToRecipients><t:Mailbox><t:Name>Jan</t:Name><t:EmailAddress>jan@contoso.pl</t:EmailAddress></t:Mailbox></t:ToRecipients>` +
  `<t:From><t:Mailbox><t:Name>Ala Kowalska</t:Name><t:EmailAddress>ala@contoso.pl</t:EmailAddress></t:Mailbox></t:From>` +
  `<t:Flag><t:FlagStatus>Flagged</t:FlagStatus></t:Flag>${extra}</t:Message>`;

describe('EwsProvider', () => {
  it('signs requests with Basic authentication and a SOAP envelope', async () => {
    const { ews, requests } = provider(() => xml(200, success('GetFolder', '<m:Folders/>')));
    await ews.verify();
    expect(requests[0]?.authorization).toBe(`Basic ${Buffer.from('CONTOSO\\ala:tajne').toString('base64')}`);
    expect(requests[0]?.body).toContain('RequestServerVersion Version="Exchange2013_SP1"');
    expect(requests[0]?.body).toContain('DistinguishedFolderId Id="inbox"');
  });

  it('lists distinguished folders with roles and the other folders once', async () => {
    const { ews } = provider((operation) =>
      xml(
        200,
        operation === 'GetFolder'
          ? success(
              'GetFolder',
              `<m:Folders>${folderXml('I', 'Odebrane', 10, 2)}${folderXml('S', 'Wysłane', 5, 0)}${folderXml('D', 'Wersje robocze', 1, 0)}${folderXml('T', 'Kosz', 0, 0)}${folderXml('J', 'Spam', 3, 3)}</m:Folders>`,
            )
          : success(
              'FindFolder',
              `<m:RootFolder><t:Folders>${folderXml('I', 'Odebrane', 10, 2)}${folderXml('P', 'Projekty', 7, 1)}<t:CalendarFolder><t:FolderId Id="K"/></t:CalendarFolder></t:Folders></m:RootFolder>`,
            ),
      ),
    );
    const folders = await ews.folders();
    expect(folders.map((folder) => [folder.id, folder.role])).toEqual([
      ['I', 'inbox'],
      ['S', 'sent'],
      ['D', 'drafts'],
      ['T', 'trash'],
      ['J', 'junk'],
      ['P', null],
    ]);
    expect(folders[0]).toMatchObject({ name: 'Odebrane', total: 10, unread: 2 });
  });

  it('pages newest first with an offset cursor, an unread restriction and a query string', async () => {
    const { ews, requests } = provider(() =>
      xml(
        200,
        success(
          'FindItem',
          `<m:RootFolder IncludesLastItemInRange="false" IndexedPagingOffset="2"><t:Items>${itemXml('a')}${itemXml('b')}</t:Items></m:RootFolder>`,
        ),
      ),
    );
    const page = await ews.messages({
      folderId: 'I',
      limit: 2,
      unreadOnly: true,
      search: 'umowa <x>',
      cursor: '4',
    });
    const body = requests[0]!.body;
    expect(body).toContain('MaxEntriesReturned="2" Offset="4"');
    expect(body).toContain('message:IsRead');
    expect(body).toContain('<m:QueryString>umowa &lt;x&gt;</m:QueryString>');
    expect(body).toContain('Order="Descending"');
    expect(page.next).toBe('6');
    expect(page.items[0]).toMatchObject({
      id: 'a',
      subject: 'Temat a',
      from: { name: 'Ala Kowalska', email: 'ala@contoso.pl' },
      to: [{ name: 'Jan', email: 'jan@contoso.pl' }],
      unread: true,
      flagged: true,
      hasAttachments: true,
      snippet: 'Podgląd',
    });
  });

  it('ends the listing on the last range and refuses a damaged cursor', async () => {
    const { ews } = provider(() =>
      xml(
        200,
        success(
          'FindItem',
          `<m:RootFolder IncludesLastItemInRange="true"><t:Items>${itemXml('a')}</t:Items></m:RootFolder>`,
        ),
      ),
    );
    expect((await ews.messages({ folderId: 'I', limit: 5 })).next).toBeNull();
    await expect(ews.messages({ folderId: 'I', limit: 5, cursor: 'x' })).rejects.toMatchObject({
      code: 'protocol',
    });
    await expect(ews.messages({ folderId: 'I', limit: 5, cursor: '-1' })).rejects.toMatchObject({
      code: 'protocol',
    });
  });

  it('reads an HTML message with copies and attachments', async () => {
    const { ews } = provider(() =>
      xml(
        200,
        success(
          'GetItem',
          `<m:Items>${itemXml(
            'a',
            '<t:Body BodyType="HTML">&lt;p&gt;Cześć&lt;/p&gt;</t:Body><t:CcRecipients><t:Mailbox><t:EmailAddress>ewa@contoso.pl</t:EmailAddress></t:Mailbox></t:CcRecipients>' +
              '<t:InternetMessageId>&lt;id@contoso.pl&gt;</t:InternetMessageId><t:Attachments><t:FileAttachment><t:Name>umowa.pdf</t:Name><t:ContentType>application/pdf</t:ContentType><t:Size>99</t:Size></t:FileAttachment></t:Attachments>',
          )}</m:Items>`,
        ),
      ),
    );
    const detail = await ews.message('I', 'a');
    expect(detail).toMatchObject({
      text: 'Cześć',
      html: '<p>Cześć</p>',
      cc: [{ email: 'ewa@contoso.pl' }],
      messageId: '<id@contoso.pl>',
      attachments: [{ name: 'umowa.pdf', contentType: 'application/pdf', size: 99 }],
    });
  });

  it('keeps text bodies and reports a missing item', async () => {
    const text = provider(() =>
      xml(
        200,
        success('GetItem', `<m:Items>${itemXml('a', '<t:Body BodyType="Text">Prosty</t:Body>')}</m:Items>`),
      ),
    );
    expect(await text.ews.message('I', 'a')).toMatchObject({ text: 'Prosty', html: null });
    const empty = provider(() => xml(200, success('GetItem', '<m:Items/>')));
    await expect(empty.ews.message('I', 'a')).rejects.toMatchObject({ code: 'not-found' });
  });

  it('updates flags, moves and trashes items', async () => {
    const { ews, requests } = provider((operation) => xml(200, success(operation, '')));
    for (const action of [
      { type: 'mark-read' },
      { type: 'mark-unread' },
      { type: 'flag' },
      { type: 'unflag' },
      { type: 'move', folderId: 'P' },
      { type: 'archive' },
      { type: 'trash' },
    ] as const) {
      await ews.act('I', ['a', 'b'], action);
    }
    await ews.act('I', [], { type: 'trash' });
    expect(requests).toHaveLength(7);
    expect(requests[0]?.body).toContain('<t:IsRead>true</t:IsRead>');
    expect(requests[0]?.body).toContain('<t:ItemId Id="b"/>');
    expect(requests[1]?.body).toContain('<t:IsRead>false</t:IsRead>');
    expect(requests[2]?.body).toContain('Flagged');
    expect(requests[3]?.body).toContain('NotFlagged');
    expect(requests[4]?.body).toContain('<m:ToFolderId><t:FolderId Id="P"/></m:ToFolderId>');
    expect(requests[5]?.body).toContain('archivemsgfolderroot');
    expect(requests[6]?.body).toContain('DistinguishedFolderId Id="deleteditems"');
  });

  it('sends and saves a copy in Sent Items, escaping every field', async () => {
    const { ews, requests } = provider((operation) => xml(200, success(operation, '<m:Items/>')));
    await ews.send({
      from: { email: 'ala@contoso.pl' },
      to: [{ name: 'Jan "J" <x>', email: 'jan@contoso.pl' }],
      cc: [{ email: 'ewa@contoso.pl' }],
      bcc: [],
      subject: 'A & B',
      text: 'Treść',
      html: '<p>Treść</p>',
    });
    const body = requests[0]!.body;
    expect(body).toContain('MessageDisposition="SendAndSaveCopy"');
    expect(body).toContain('DistinguishedFolderId Id="sentitems"');
    expect(body).toContain('<t:Subject>A &amp; B</t:Subject>');
    expect(body).toContain('<t:Body BodyType="HTML">&lt;p&gt;Treść&lt;/p&gt;</t:Body>');
    expect(body).toContain('Jan &quot;J&quot; &lt;x&gt;');
    expect(body).not.toContain('BccRecipients');
    await ews.send({
      from: { email: 'a@b.pl' },
      to: [{ email: 'c@d.pl' }],
      cc: [],
      bcc: [{ email: 'e@f.pl' }],
      subject: 's',
      text: 'prosty',
    });
    expect(requests[1]?.body).toContain('<t:Body BodyType="Text">prosty</t:Body>');
    expect(requests[1]?.body).toContain('BccRecipients');
  });

  it('maps server answers to connector errors', async () => {
    const cases: [string, string][] = [
      ['ErrorItemNotFound', 'not-found'],
      ['ErrorFolderNotFound', 'not-found'],
      ['ErrorAccessDenied', 'auth'],
      ['ErrorServerBusy', 'rate-limited'],
      ['ErrorInvalidServerVersion', 'unsupported'],
      ['ErrorSomethingElse', 'protocol'],
    ];
    for (const [response, code] of cases) {
      const { ews } = provider(() => xml(200, failure('GetFolder', response)));
      await expect(ews.verify()).rejects.toMatchObject({ code });
    }
    await expect(provider(() => xml(401, '')).ews.verify()).rejects.toMatchObject({ code: 'auth' });
    await expect(provider(() => xml(503, '')).ews.verify()).rejects.toMatchObject({ code: 'unreachable' });
    await expect(
      provider(() =>
        xml(500, envelope('<soap:Fault><faultstring>x</faultstring></soap:Fault>')),
      ).ews.verify(),
    ).rejects.toMatchObject({ code: 'protocol' });
    await expect(provider(() => xml(200, '<broken')).ews.verify()).rejects.toMatchObject({
      code: 'protocol',
    });
  });

  it('refuses non-public servers and reports an unreachable one', async () => {
    const internal = new EwsProvider({
      settings: { url: 'https://10.0.0.5/EWS/Exchange.asmx', email: 'a@b.pl' },
      credentials: { kind: 'password', username: 'u', password: 'p' },
      lookup: publicLookup,
    });
    await expect(internal.verify()).rejects.toMatchObject({ code: 'forbidden-host' });
    const down = new EwsProvider({
      settings: { url: 'https://mail.contoso.pl/EWS/Exchange.asmx', email: 'a@b.pl' },
      credentials: { kind: 'password', username: 'u', password: 'p' },
      lookup: publicLookup,
      fetch: async () => {
        throw new Error('ECONNREFUSED');
      },
    });
    await expect(down.verify()).rejects.toMatchObject({ code: 'unreachable' });
    await expect(down.close()).resolves.toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
