// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/graph-provider.ts
// Responsibility:   Implements graph-provider.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type AccessTokenSource, callJson, type Fetch, inBatches, withRefreshedToken } from './http.js';
import { htmlToText, snippetOf } from './mime.js';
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

const ORIGIN = 'https://graph.microsoft.com';
const API = `${ORIGIN}/v1.0/me`;
const LIST_FIELDS = 'id,subject,from,toRecipients,receivedDateTime,bodyPreview,isRead,flag,hasAttachments';
const WELL_KNOWN: [id: string, role: FolderRole][] = [
  ['inbox', 'inbox'],
  ['sentitems', 'sent'],
  ['drafts', 'drafts'],
  ['deleteditems', 'trash'],
  ['junkemail', 'junk'],
  ['archive', 'archive'],
];

interface GraphRecipient {
  emailAddress?: { name?: string; address?: string };
}

interface GraphMessage {
  id: string;
  subject?: string;
  from?: GraphRecipient;
  toRecipients?: GraphRecipient[];
  ccRecipients?: GraphRecipient[];
  receivedDateTime?: string;
  bodyPreview?: string;
  isRead?: boolean;
  flag?: { flagStatus?: string };
  hasAttachments?: boolean;
  internetMessageId?: string;
  body?: { contentType?: string; content?: string };
}

interface GraphFolder {
  id: string;
  displayName: string;
  totalItemCount?: number;
  unreadItemCount?: number;
}

function address(recipient: GraphRecipient | undefined): Address | null {
  const email = recipient?.emailAddress?.address;
  if (!email) return null;
  const name = recipient.emailAddress?.name;
  return name && name !== email ? { name, email } : { email };
}

function addresses(list: GraphRecipient[] | undefined): Address[] {
  return (list ?? []).flatMap((entry) => address(entry) ?? []);
}

function recipients(list: Address[]): GraphRecipient[] {
  return list.map((entry) => ({
    emailAddress: { address: entry.email, ...(entry.name ? { name: entry.name } : {}) },
  }));
}

/** Encodes the continuation link Graph returned; only links to Graph itself are accepted back. */
function decodeCursor(cursor: string): string {
  const link = Buffer.from(cursor, 'base64url').toString('utf8');
  if (!link.startsWith(`${ORIGIN}/`)) throw new ConnectorError('protocol', 'The page cursor is not valid.');
  return link;
}

export class GraphProvider implements MailProvider {
  constructor(
    private readonly accessToken: AccessTokenSource,
    private readonly fetchImpl: Fetch = fetch,
  ) {}

  private async call<T>(
    url: string,
    request: { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown; headers?: Record<string, string> } = {},
  ): Promise<T | null> {
    return withRefreshedToken(this.accessToken, (token) =>
      callJson<T>(this.fetchImpl, url, { token, ...request }),
    );
  }

  private async required<T>(url: string, headers?: Record<string, string>): Promise<T> {
    const result = await this.call<T>(url, headers ? { headers } : {});
    if (result === null) throw new ConnectorError('protocol', 'The provider sent an empty answer.');
    return result;
  }

  async folders(): Promise<Folder[]> {
    const known = await inBatches(WELL_KNOWN, 6, async ([name, role]) => {
      try {
        const folder = await this.required<GraphFolder>(`${API}/mailFolders/${name}`);
        return { folder, role };
      } catch (error) {
        if (error instanceof ConnectorError && error.code === 'not-found') return null;
        throw error;
      }
    });
    const roles = new Map<string, FolderRole>();
    const result: Folder[] = [];
    for (const entry of known) {
      if (!entry) continue;
      roles.set(entry.folder.id, entry.role);
      result.push({
        id: entry.folder.id,
        name: entry.folder.displayName,
        role: entry.role,
        unread: entry.folder.unreadItemCount ?? 0,
        total: entry.folder.totalItemCount ?? 0,
      });
    }
    const others = await this.required<{ value: GraphFolder[] }>(`${API}/mailFolders?$top=100`);
    for (const folder of others.value) {
      if (roles.has(folder.id)) continue;
      result.push({
        id: folder.id,
        name: folder.displayName,
        role: null,
        unread: folder.unreadItemCount ?? 0,
        total: folder.totalItemCount ?? 0,
      });
    }
    return result;
  }

  async messages(query: MessageQuery): Promise<Page<MessageSummary>> {
    let url: string;
    if (query.cursor) {
      url = decodeCursor(query.cursor);
    } else {
      const base = `${API}/mailFolders/${encodeURIComponent(query.folderId)}/messages?$top=${query.limit}&$select=${LIST_FIELDS}`;
      if (query.search) {
        url = `${base}&$search=${encodeURIComponent(`"${query.search.replaceAll('"', ' ')}"`)}`;
      } else {
        const filter = query.unreadOnly
          ? 'receivedDateTime ge 1900-01-01T00:00:00Z and isRead eq false'
          : 'receivedDateTime ge 1900-01-01T00:00:00Z';
        url = `${base}&$orderby=${encodeURIComponent('receivedDateTime desc')}&$filter=${encodeURIComponent(filter)}`;
      }
    }
    const page = await this.required<{ value: GraphMessage[]; '@odata.nextLink'?: string }>(url);
    const unreadOnly = query.unreadOnly && query.search;
    const items = page.value
      .filter((message) => !unreadOnly || message.isRead === false)
      .map((message) => this.summary(query.folderId, message));
    const next = page['@odata.nextLink'];
    return { items, next: next ? Buffer.from(next, 'utf8').toString('base64url') : null };
  }

  private summary(folderId: string, message: GraphMessage): MessageSummary {
    return {
      id: message.id,
      folderId,
      subject: message.subject ?? '',
      from: address(message.from),
      to: addresses(message.toRecipients),
      receivedAt: message.receivedDateTime ?? new Date(0).toISOString(),
      snippet: message.bodyPreview ?? '',
      unread: message.isRead === false,
      flagged: message.flag?.flagStatus === 'flagged',
      hasAttachments: message.hasAttachments ?? false,
    };
  }

  async message(folderId: string, id: string): Promise<MessageDetail> {
    const encoded = encodeURIComponent(id);
    const message = await this.required<GraphMessage>(
      `${API}/messages/${encoded}?$select=${LIST_FIELDS},ccRecipients,internetMessageId,body`,
      { prefer: 'outlook.body-content-type="html"' },
    );
    const attachments: AttachmentInfo[] = message.hasAttachments
      ? (
          await this.required<{ value: { name?: string; contentType?: string; size?: number }[] }>(
            `${API}/messages/${encoded}/attachments?$select=name,contentType,size`,
          )
        ).value.map((entry) => ({
          name: entry.name ?? '',
          contentType: entry.contentType ?? 'application/octet-stream',
          size: entry.size ?? 0,
        }))
      : [];
    const isHtml = message.body?.contentType?.toLowerCase() === 'html';
    const content = message.body?.content ?? '';
    const text = isHtml ? htmlToText(content) : content;
    return {
      ...this.summary(folderId, message),
      snippet: message.bodyPreview ?? snippetOf(text),
      cc: addresses(message.ccRecipients),
      messageId: message.internetMessageId ?? null,
      text,
      html: isHtml ? content : null,
      attachments,
    };
  }

  async act(_folderId: string, ids: readonly string[], action: MessageAction): Promise<void> {
    await inBatches(ids, 4, async (id) => {
      const url = `${API}/messages/${encodeURIComponent(id)}`;
      switch (action.type) {
        case 'mark-read':
          await this.call(url, { method: 'PATCH', body: { isRead: true } });
          return;
        case 'mark-unread':
          await this.call(url, { method: 'PATCH', body: { isRead: false } });
          return;
        case 'flag':
          await this.call(url, { method: 'PATCH', body: { flag: { flagStatus: 'flagged' } } });
          return;
        case 'unflag':
          await this.call(url, { method: 'PATCH', body: { flag: { flagStatus: 'notFlagged' } } });
          return;
        case 'move':
          await this.call(`${url}/move`, { method: 'POST', body: { destinationId: action.folderId } });
          return;
        case 'archive':
          await this.call(`${url}/move`, { method: 'POST', body: { destinationId: 'archive' } });
          return;
        case 'trash':
          await this.call(`${url}/move`, { method: 'POST', body: { destinationId: 'deleteditems' } });
      }
    });
  }

  async send(message: OutgoingMessage): Promise<void> {
    await this.call(`${API}/sendMail`, {
      method: 'POST',
      body: {
        message: {
          subject: message.subject,
          body: message.html
            ? { contentType: 'HTML', content: message.html }
            : { contentType: 'Text', content: message.text },
          toRecipients: recipients(message.to),
          ccRecipients: recipients(message.cc),
          bccRecipients: recipients(message.bcc),
        },
        saveToSentItems: true,
      },
    });
  }

  async close(): Promise<void> {
    // Stateless HTTP API: nothing is held open.
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
