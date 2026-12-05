// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/gmail-provider.ts
// Responsibility:   Implements gmail-provider.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type AccessTokenSource, callJson, type Fetch, inBatches, withRefreshedToken } from './http.js';
import { composeRaw, htmlToText, parseAddressList, snippetOf } from './mime.js';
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
} from './types.js';

const API = 'https://gmail.googleapis.com/gmail/v1/users/me';
const METADATA_PARAMETERS =
  'format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date';
const SYSTEM_FOLDERS: [id: string, name: string, role: FolderRole][] = [
  ['INBOX', 'Inbox', 'inbox'],
  ['SENT', 'Sent', 'sent'],
  ['DRAFT', 'Drafts', 'drafts'],
  ['TRASH', 'Trash', 'trash'],
  ['SPAM', 'Spam', 'junk'],
];

interface GmailLabel {
  id: string;
  name: string;
  type?: string;
  messagesTotal?: number;
  messagesUnread?: number;
}

interface GmailPart {
  mimeType?: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string; size?: number; attachmentId?: string };
  parts?: GmailPart[];
}

interface GmailMessage {
  id: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: GmailPart;
}

function header(part: GmailPart | undefined, name: string): string {
  return part?.headers?.find((entry) => entry.name.toLowerCase() === name.toLowerCase())?.value ?? '';
}

function collect(
  part: GmailPart,
  found: { text: string | null; html: string | null; attachments: AttachmentInfo[] },
): void {
  if (part.filename) {
    found.attachments.push({
      name: part.filename,
      contentType: part.mimeType ?? 'application/octet-stream',
      size: part.body?.size ?? 0,
    });
  } else if (part.body?.data && part.mimeType === 'text/plain' && found.text === null) {
    found.text = Buffer.from(part.body.data, 'base64url').toString('utf8');
  } else if (part.body?.data && part.mimeType === 'text/html' && found.html === null) {
    found.html = Buffer.from(part.body.data, 'base64url').toString('utf8');
  }
  for (const nested of part.parts ?? []) collect(nested, found);
}

function labelChange(
  folderId: string,
  action: Exclude<MessageAction, { type: 'trash' }>,
): { addLabelIds?: string[]; removeLabelIds?: string[] } {
  switch (action.type) {
    case 'mark-read':
      return { removeLabelIds: ['UNREAD'] };
    case 'mark-unread':
      return { addLabelIds: ['UNREAD'] };
    case 'flag':
      return { addLabelIds: ['STARRED'] };
    case 'unflag':
      return { removeLabelIds: ['STARRED'] };
    case 'archive':
      return { removeLabelIds: ['INBOX'] };
    case 'move':
      return { addLabelIds: [action.folderId], removeLabelIds: [folderId] };
  }
}

export class GmailProvider implements MailProvider {
  constructor(
    private readonly accessToken: AccessTokenSource,
    private readonly fetchImpl: Fetch = fetch,
  ) {}

  private async call<T>(
    path: string,
    request: { method?: 'GET' | 'POST'; body?: unknown } = {},
  ): Promise<T | null> {
    return withRefreshedToken(this.accessToken, (token) =>
      callJson<T>(this.fetchImpl, `${API}${path}`, { token, ...request }),
    );
  }

  private async required<T>(
    path: string,
    request: { method?: 'GET' | 'POST'; body?: unknown } = {},
  ): Promise<T> {
    const result = await this.call<T>(path, request);
    if (result === null) throw new ConnectorError('protocol', 'The provider sent an empty answer.');
    return result;
  }

  async folders(): Promise<Folder[]> {
    const listed = await this.required<{ labels?: GmailLabel[] }>('/labels');
    const system = await inBatches(SYSTEM_FOLDERS, 5, async ([id, name, role]) => {
      const label = await this.required<GmailLabel>(`/labels/${id}`);
      return { id, name, role, unread: label.messagesUnread ?? 0, total: label.messagesTotal ?? 0 };
    });
    const user = (listed.labels ?? [])
      .filter((label) => label.type === 'user')
      .map((label) => ({ id: label.id, name: label.name, role: null, unread: 0, total: 0 }));
    return [...system, ...user];
  }

  async messages(query: MessageQuery): Promise<Page<MessageSummary>> {
    const parameters = new URLSearchParams({ maxResults: String(query.limit), labelIds: query.folderId });
    const terms = [query.unreadOnly ? 'is:unread' : '', query.search ?? ''].filter(Boolean);
    if (terms.length > 0) parameters.set('q', terms.join(' '));
    if (query.cursor) parameters.set('pageToken', query.cursor);
    if (query.folderId === 'TRASH' || query.folderId === 'SPAM') parameters.set('includeSpamTrash', 'true');
    const listed = await this.required<{ messages?: { id: string }[]; nextPageToken?: string }>(
      `/messages?${parameters.toString()}`,
    );
    const items = await inBatches(listed.messages ?? [], 8, async ({ id }) => {
      const message = await this.required<GmailMessage>(
        `/messages/${encodeURIComponent(id)}?${METADATA_PARAMETERS}`,
      );
      return this.summary(query.folderId, message);
    });
    return { items, next: listed.nextPageToken ?? null };
  }

  private summary(folderId: string, message: GmailMessage): MessageSummary {
    const from = parseAddressList(header(message.payload, 'From'))[0] ?? null;
    return {
      id: message.id,
      folderId,
      subject: header(message.payload, 'Subject'),
      from,
      to: parseAddressList(header(message.payload, 'To')),
      receivedAt: new Date(Number(message.internalDate ?? 0)).toISOString(),
      snippet: message.snippet ?? '',
      unread: message.labelIds?.includes('UNREAD') ?? false,
      flagged: message.labelIds?.includes('STARRED') ?? false,
      hasAttachments: false,
    };
  }

  async message(folderId: string, id: string): Promise<MessageDetail> {
    const message = await this.required<GmailMessage>(`/messages/${encodeURIComponent(id)}?format=full`);
    const found: { text: string | null; html: string | null; attachments: AttachmentInfo[] } = {
      text: null,
      html: null,
      attachments: [],
    };
    if (message.payload) collect(message.payload, found);
    const text = found.text ?? (found.html ? htmlToText(found.html) : '');
    const cc: Address[] = parseAddressList(header(message.payload, 'Cc'));
    return {
      ...this.summary(folderId, message),
      snippet: message.snippet ?? snippetOf(text),
      hasAttachments: found.attachments.length > 0,
      cc,
      messageId: header(message.payload, 'Message-ID') || null,
      text,
      html: found.html,
      attachments: found.attachments,
    };
  }

  async act(folderId: string, ids: readonly string[], action: MessageAction): Promise<void> {
    if (ids.length === 0) return;
    if (action.type === 'trash') {
      for (const id of ids) await this.call(`/messages/${encodeURIComponent(id)}/trash`, { method: 'POST' });
      return;
    }
    const change = labelChange(folderId, action);
    await this.call('/messages/batchModify', { method: 'POST', body: { ids: [...ids], ...change } });
  }

  async send(message: OutgoingMessage): Promise<void> {
    const raw = await composeRaw(message);
    await this.call('/messages/send', { method: 'POST', body: { raw: raw.toString('base64url') } });
  }

  async close(): Promise<void> {
    // Stateless HTTP API: nothing is held open.
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
