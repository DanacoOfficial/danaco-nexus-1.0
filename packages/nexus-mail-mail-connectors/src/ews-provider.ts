// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/ews-provider.ts
// Responsibility:   Implements ews-provider.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { htmlToText, snippetOf } from './mime.js';
import { assertPublicHttpsUrl, type HostLookup } from './net-guard.js';
import { statusError } from './http.js';
import {
  type Address,
  type AttachmentInfo,
  ConnectorError,
  type Folder,
  type FolderRole,
  type MailProvider,
  type MessageAction,
  type MessageDetail,
  type MessageQuery,
  type MessageSummary,
  type OutgoingMessage,
  type Page,
  type PasswordCredentials,
} from './types.js';
import { child, children, escapeXml, find, findAll, parseXml, textOf, type XmlNode } from './xml.js';

export interface EwsAccountSettings {
  /** Address of Exchange.asmx, for example `https://mail.example.com/EWS/Exchange.asmx`. */
  url: string;
  email: string;
}

export interface EwsProviderOptions {
  settings: EwsAccountSettings;
  credentials: PasswordCredentials;
  fetch?: typeof fetch;
  lookup?: HostLookup;
}

const DISTINGUISHED: [name: string, role: FolderRole][] = [
  ['inbox', 'inbox'],
  ['sentitems', 'sent'],
  ['drafts', 'drafts'],
  ['deleteditems', 'trash'],
  ['junkemail', 'junk'],
];

const ENVELOPE_OPEN =
  '<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" ' +
  'xmlns:t="http://schemas.microsoft.com/exchange/services/2006/types" ' +
  'xmlns:m="http://schemas.microsoft.com/exchange/services/2006/messages">' +
  '<soap:Header><t:RequestServerVersion Version="Exchange2013_SP1"/></soap:Header><soap:Body>';
const ENVELOPE_CLOSE = '</soap:Body></soap:Envelope>';

const LIST_FIELDS = [
  'item:Subject',
  'message:From',
  'item:DateTimeReceived',
  'message:IsRead',
  'item:HasAttachments',
  'item:Flag',
  'item:Preview',
  'message:ToRecipients',
];

function fieldUris(fields: readonly string[]): string {
  return `<t:AdditionalProperties>${fields.map((field) => `<t:FieldURI FieldURI="${field}"/>`).join('')}</t:AdditionalProperties>`;
}

function mailbox(entry: Address): string {
  return `<t:Mailbox>${entry.name ? `<t:Name>${escapeXml(entry.name)}</t:Name>` : ''}<t:EmailAddress>${escapeXml(entry.email)}</t:EmailAddress></t:Mailbox>`;
}

function recipientsXml(tag: string, list: Address[]): string {
  return list.length === 0 ? '' : `<t:${tag}>${list.map(mailbox).join('')}</t:${tag}>`;
}

function personOf(node: XmlNode | undefined): Address | null {
  const box = find(node, 'Mailbox') ?? node;
  const email = textOf(child(box, 'EmailAddress'));
  if (!email) return null;
  const name = textOf(child(box, 'Name'));
  return name && name !== email ? { name, email } : { email };
}

function peopleOf(node: XmlNode | undefined): Address[] {
  return children(node, 'Mailbox').flatMap((entry) => personOf(entry) ?? []);
}

function errorFor(code: string): ConnectorError {
  if (code === 'ErrorItemNotFound' || code === 'ErrorFolderNotFound') {
    return new ConnectorError('not-found', 'The server has no such item.');
  }
  if (code === 'ErrorAccessDenied' || code === 'ErrorImpersonateUserDenied') {
    return new ConnectorError('auth', 'The server denied access to the mailbox.');
  }
  if (code === 'ErrorServerBusy' || code === 'ErrorTimeoutExpired') {
    return new ConnectorError('rate-limited', 'The server is busy.');
  }
  if (code === 'ErrorInvalidRequest' || code === 'ErrorInvalidServerVersion') {
    return new ConnectorError('unsupported', 'The server does not support the request.');
  }
  return new ConnectorError('protocol', 'The server rejected the request.');
}

/** Exchange Server on-premises through Exchange Web Services; Basic authentication over HTTPS. */
export class EwsProvider implements MailProvider {
  constructor(private readonly options: EwsProviderOptions) {}

  private async request(body: string): Promise<XmlNode> {
    const { settings, credentials } = this.options;
    const url = await assertPublicHttpsUrl(settings.url, this.options.lookup);
    let response: Response;
    try {
      response = await (this.options.fetch ?? fetch)(url, {
        method: 'POST',
        headers: {
          'content-type': 'text/xml; charset=utf-8',
          authorization: `Basic ${Buffer.from(`${credentials.username}:${credentials.password}`, 'utf8').toString('base64')}`,
        },
        body: `${ENVELOPE_OPEN}${body}${ENVELOPE_CLOSE}`,
        redirect: 'error',
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new ConnectorError('unreachable', 'The Exchange server did not answer.');
    }
    const text = await response.text();
    if (!response.ok && response.status !== 500)
      throw statusError(response.status, response.status === 403 ? text.slice(0, 2000) : '');
    const document = parseXml(text);
    if (find(document, 'Fault'))
      throw new ConnectorError('protocol', 'The Exchange server returned a fault.');
    for (const message of findAll(document, 'ResponseMessages').flatMap((node) => node.children)) {
      if (message.attributes['ResponseClass'] === 'Error') {
        throw errorFor(textOf(child(message, 'ResponseCode')));
      }
    }
    return document;
  }

  /** Checks the login and the endpoint: reads the inbox folder. */
  async verify(): Promise<void> {
    await this.request(
      '<m:GetFolder><m:FolderShape><t:BaseShape>IdOnly</t:BaseShape></m:FolderShape><m:FolderIds><t:DistinguishedFolderId Id="inbox"/></m:FolderIds></m:GetFolder>',
    );
  }

  async folders(): Promise<Folder[]> {
    const fixed = await this.request(
      `<m:GetFolder><m:FolderShape><t:BaseShape>Default</t:BaseShape></m:FolderShape><m:FolderIds>${DISTINGUISHED.map(([name]) => `<t:DistinguishedFolderId Id="${name}"/>`).join('')}</m:FolderIds></m:GetFolder>`,
    );
    const roles = new Map<string, FolderRole>();
    const result: Folder[] = findAll(fixed, 'Folder').map((node, index) => {
      const id = child(node, 'FolderId')?.attributes['Id'] ?? '';
      const role = DISTINGUISHED[index]?.[1] ?? null;
      if (role) roles.set(id, role);
      return {
        id,
        name: textOf(child(node, 'DisplayName')),
        role,
        unread: Number(textOf(child(node, 'UnreadCount'))) || 0,
        total: Number(textOf(child(node, 'TotalCount'))) || 0,
      };
    });
    const others = await this.request(
      '<m:FindFolder Traversal="Deep"><m:FolderShape><t:BaseShape>Default</t:BaseShape></m:FolderShape><m:ParentFolderIds><t:DistinguishedFolderId Id="msgfolderroot"/></m:ParentFolderIds></m:FindFolder>',
    );
    for (const node of findAll(others, 'Folder')) {
      const id = child(node, 'FolderId')?.attributes['Id'] ?? '';
      if (!id || roles.has(id)) continue;
      result.push({
        id,
        name: textOf(child(node, 'DisplayName')),
        role: null,
        unread: Number(textOf(child(node, 'UnreadCount'))) || 0,
        total: Number(textOf(child(node, 'TotalCount'))) || 0,
      });
    }
    return result;
  }

  async messages(query: MessageQuery): Promise<Page<MessageSummary>> {
    const offset = query.cursor ? Number(query.cursor) : 0;
    if (!Number.isInteger(offset) || offset < 0)
      throw new ConnectorError('protocol', 'The page cursor is not valid.');
    const restriction = query.unreadOnly
      ? '<m:Restriction><t:IsEqualTo><t:FieldURI FieldURI="message:IsRead"/><t:FieldURIOrConstant><t:Constant Value="false"/></t:FieldURIOrConstant></t:IsEqualTo></m:Restriction>'
      : '';
    const search = query.search ? `<m:QueryString>${escapeXml(query.search)}</m:QueryString>` : '';
    const document = await this.request(
      `<m:FindItem Traversal="Shallow"><m:ItemShape><t:BaseShape>IdOnly</t:BaseShape>${fieldUris(LIST_FIELDS)}</m:ItemShape>` +
        `<m:IndexedPageItemView MaxEntriesReturned="${query.limit}" Offset="${offset}" BasePoint="Beginning"/>${restriction}` +
        '<m:SortOrder><t:FieldOrder Order="Descending"><t:FieldURI FieldURI="item:DateTimeReceived"/></t:FieldOrder></m:SortOrder>' +
        `<m:ParentFolderIds><t:FolderId Id="${escapeXml(query.folderId)}"/></m:ParentFolderIds>${search}</m:FindItem>`,
    );
    const items = findAll(find(document, 'RootFolder'), 'Message').map((node) =>
      this.summary(query.folderId, node),
    );
    const last = find(document, 'RootFolder')?.attributes['IncludesLastItemInRange'] === 'true';
    return { items, next: last || items.length === 0 ? null : String(offset + items.length) };
  }

  private summary(folderId: string, node: XmlNode): MessageSummary {
    return {
      id: child(node, 'ItemId')?.attributes['Id'] ?? '',
      folderId,
      subject: textOf(child(node, 'Subject')),
      from: personOf(child(node, 'From')),
      to: peopleOf(child(node, 'ToRecipients')),
      receivedAt: textOf(child(node, 'DateTimeReceived')) || new Date(0).toISOString(),
      snippet: textOf(child(node, 'Preview')),
      unread: textOf(child(node, 'IsRead')) === 'false',
      flagged: textOf(find(child(node, 'Flag'), 'FlagStatus')) === 'Flagged',
      hasAttachments: textOf(child(node, 'HasAttachments')) === 'true',
    };
  }

  async message(folderId: string, id: string): Promise<MessageDetail> {
    const document = await this.request(
      '<m:GetItem><m:ItemShape><t:BaseShape>Default</t:BaseShape><t:BodyType>Best</t:BodyType>' +
        fieldUris([...LIST_FIELDS, 'message:CcRecipients', 'message:InternetMessageId', 'item:Attachments']) +
        `</m:ItemShape><m:ItemIds><t:ItemId Id="${escapeXml(id)}"/></m:ItemIds></m:GetItem>`,
    );
    const node = findAll(document, 'Message')[0];
    if (!node) throw new ConnectorError('not-found', 'The server has no such item.');
    const body = child(node, 'Body');
    const isHtml = body?.attributes['BodyType'] === 'HTML';
    const content = body?.text ?? '';
    const text = isHtml ? htmlToText(content) : content;
    const attachments: AttachmentInfo[] = findAll(child(node, 'Attachments'), 'FileAttachment').map(
      (entry) => ({
        name: textOf(child(entry, 'Name')),
        contentType: textOf(child(entry, 'ContentType')) || 'application/octet-stream',
        size: Number(textOf(child(entry, 'Size'))) || 0,
      }),
    );
    return {
      ...this.summary(folderId, node),
      snippet: textOf(child(node, 'Preview')) || snippetOf(text),
      cc: peopleOf(child(node, 'CcRecipients')),
      messageId: textOf(child(node, 'InternetMessageId')) || null,
      text,
      html: isHtml ? content : null,
      attachments,
    };
  }

  private itemIds(ids: readonly string[]): string {
    return ids.map((id) => `<t:ItemId Id="${escapeXml(id)}"/>`).join('');
  }

  private update(ids: readonly string[], field: string, value: string): Promise<XmlNode> {
    const changes = ids
      .map(
        (id) =>
          `<t:ItemChange><t:ItemId Id="${escapeXml(id)}"/><t:Updates><t:SetItemField><t:FieldURI FieldURI="${field}"/>${value}</t:SetItemField></t:Updates></t:ItemChange>`,
      )
      .join('');
    return this.request(
      `<m:UpdateItem MessageDisposition="SaveOnly" ConflictResolution="AlwaysOverwrite"><m:ItemChanges>${changes}</m:ItemChanges></m:UpdateItem>`,
    );
  }

  private move(ids: readonly string[], destination: string): Promise<XmlNode> {
    return this.request(
      `<m:MoveItem><m:ToFolderId>${destination}</m:ToFolderId><m:ItemIds>${this.itemIds(ids)}</m:ItemIds></m:MoveItem>`,
    );
  }

  async act(_folderId: string, ids: readonly string[], action: MessageAction): Promise<void> {
    if (ids.length === 0) return;
    switch (action.type) {
      case 'mark-read':
        await this.update(ids, 'message:IsRead', '<t:Message><t:IsRead>true</t:IsRead></t:Message>');
        return;
      case 'mark-unread':
        await this.update(ids, 'message:IsRead', '<t:Message><t:IsRead>false</t:IsRead></t:Message>');
        return;
      case 'flag':
        await this.update(
          ids,
          'item:Flag',
          '<t:Message><t:Flag><t:FlagStatus>Flagged</t:FlagStatus></t:Flag></t:Message>',
        );
        return;
      case 'unflag':
        await this.update(
          ids,
          'item:Flag',
          '<t:Message><t:Flag><t:FlagStatus>NotFlagged</t:FlagStatus></t:Flag></t:Message>',
        );
        return;
      case 'move':
        await this.move(ids, `<t:FolderId Id="${escapeXml(action.folderId)}"/>`);
        return;
      case 'archive':
        await this.move(ids, '<t:DistinguishedFolderId Id="archivemsgfolderroot"/>');
        return;
      case 'trash':
        await this.move(ids, '<t:DistinguishedFolderId Id="deleteditems"/>');
    }
  }

  async send(message: OutgoingMessage): Promise<void> {
    const body = message.html
      ? `<t:Body BodyType="HTML">${escapeXml(message.html)}</t:Body>`
      : `<t:Body BodyType="Text">${escapeXml(message.text)}</t:Body>`;
    await this.request(
      '<m:CreateItem MessageDisposition="SendAndSaveCopy"><m:SavedItemFolderId><t:DistinguishedFolderId Id="sentitems"/></m:SavedItemFolderId><m:Items><t:Message>' +
        `<t:Subject>${escapeXml(message.subject)}</t:Subject>${body}` +
        `${recipientsXml('ToRecipients', message.to)}${recipientsXml('CcRecipients', message.cc)}${recipientsXml('BccRecipients', message.bcc)}` +
        '</t:Message></m:Items></m:CreateItem>',
    );
  }

  async close(): Promise<void> {
    // Stateless HTTP API: nothing is held open.
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
