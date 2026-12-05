// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/imap-provider.ts
// Responsibility:   Implements imap-provider.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { ImapFlow, type FetchMessageObject, type MessageStructureObject } from 'imapflow';
import { createTransport } from 'nodemailer';
import { composeRaw, htmlToText, snippetOf } from './mime.js';
import { type HostLookup, resolvePublicHost, systemLookup } from './net-guard.js';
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
  type ServerEndpoint,
} from './types.js';

export interface ImapAccountSettings {
  imap: ServerEndpoint;
  smtp: ServerEndpoint;
  /** Address used as the envelope sender and in the From header. */
  email: string;
}

export interface ImapProviderOptions {
  settings: ImapAccountSettings;
  credentials: PasswordCredentials;
  lookup?: HostLookup;
  /** Reports a non-fatal failure after the message was already sent (the copy in Sent). */
  report?: (event: string) => void;
  createClient?: (options: ConstructorParameters<typeof ImapFlow>[0]) => ImapFlow;
  /** A mail server of the local test stack: private addresses are allowed and its CA is trusted. */
  referenceServer?: { ca: Buffer | string; servername?: string };
}

const MAX_BODY_BYTES = 2 * 1024 * 1024;
const SPECIAL_USE: Record<string, FolderRole> = {
  '\\Inbox': 'inbox',
  '\\Sent': 'sent',
  '\\Drafts': 'drafts',
  '\\Trash': 'trash',
  '\\Junk': 'junk',
  '\\Archive': 'archive',
  '\\All': 'archive',
};

function roleOf(path: string, specialUse: string | undefined): FolderRole | null {
  if (path.toUpperCase() === 'INBOX') return 'inbox';
  return specialUse ? (SPECIAL_USE[specialUse] ?? null) : null;
}

function address(entry: { name?: string | undefined; address?: string | undefined }): Address | null {
  if (!entry.address) return null;
  return entry.name ? { name: entry.name, email: entry.address } : { email: entry.address };
}

function addresses(
  list: { name?: string | undefined; address?: string | undefined }[] | undefined,
): Address[] {
  return (list ?? []).flatMap((entry) => address(entry) ?? []);
}

function instant(value: Date | string | undefined): string {
  const date = value instanceof Date ? value : new Date(value ?? 0);
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

interface Parts {
  text: string | null;
  html: string | null;
  attachments: { part: string; info: AttachmentInfo }[];
}

/** Walks a BODYSTRUCTURE and picks the first text and HTML bodies and the attachments. */
export function inspectStructure(root: MessageStructureObject | undefined): Parts {
  const parts: Parts = { text: null, html: null, attachments: [] };
  const visit = (node: MessageStructureObject, fallbackPart: string): void => {
    if (node.childNodes?.length) {
      node.childNodes.forEach((entry, index) => {
        visit(entry, node.part ? `${node.part}.${index + 1}` : String(index + 1));
      });
      return;
    }
    const part = node.part ?? fallbackPart;
    const type = node.type.toLowerCase();
    const attached = node.disposition?.toLowerCase() === 'attachment';
    if (!attached && type === 'text/plain' && parts.text === null) parts.text = part;
    else if (!attached && type === 'text/html' && parts.html === null) parts.html = part;
    else if (type !== 'message/rfc822' || attached) {
      const name = node.dispositionParameters?.['filename'] ?? node.parameters?.['name'] ?? '';
      if (attached || name)
        parts.attachments.push({ part, info: { name, contentType: type, size: node.size ?? 0 } });
    }
  };
  if (root) visit(root, '1');
  return parts;
}

function failure(error: unknown): ConnectorError {
  if (error instanceof ConnectorError) return error;
  const details = error as { authenticationFailed?: boolean; code?: string; responseStatus?: string };
  if (details.authenticationFailed) return new ConnectorError('auth', 'The server refused the login.');
  if (details.responseStatus === 'NO' || details.responseStatus === 'BAD') {
    return new ConnectorError('protocol', 'The server rejected the command.');
  }
  if (
    ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET', 'CONNECT_TIMEOUT', 'EAI_AGAIN'].includes(
      details.code ?? '',
    )
  ) {
    return new ConnectorError('unreachable', 'The mail server did not answer.');
  }
  return new ConnectorError('protocol', 'The mail server connection failed.');
}

export class ImapProvider implements MailProvider {
  private client: ImapFlow | null = null;

  constructor(private readonly options: ImapProviderOptions) {}

  private address(host: string): Promise<string> {
    return this.options.referenceServer
      ? Promise.resolve(host)
      : resolvePublicHost(host, this.options.lookup ?? systemLookup);
  }

  private tls(host: string) {
    const reference = this.options.referenceServer;
    return { servername: reference?.servername ?? host, ...(reference ? { ca: reference.ca } : {}) };
  }

  private async connection(): Promise<ImapFlow> {
    if (this.client?.usable) return this.client;
    const { settings, credentials } = this.options;
    const ip = await this.address(settings.imap.host);
    const flowOptions = {
      host: ip,
      servername: this.options.referenceServer?.servername ?? settings.imap.host,
      tls: this.tls(settings.imap.host),
      port: settings.imap.port,
      secure: settings.imap.security === 'tls',
      doSTARTTLS: settings.imap.security === 'starttls',
      auth: { user: credentials.username, pass: credentials.password },
      logger: false as const,
      connectionTimeout: 15_000,
      greetingTimeout: 10_000,
      socketTimeout: 60_000,
      disableAutoIdle: true,
    };
    const client = this.options.createClient?.(flowOptions) ?? new ImapFlow(flowOptions);
    client.on('error', () => undefined);
    try {
      await client.connect();
    } catch (error) {
      throw failure(error);
    }
    this.client = client;
    return client;
  }

  private async withClient<T>(work: (client: ImapFlow) => Promise<T>): Promise<T> {
    const client = await this.connection();
    try {
      return await work(client);
    } catch (error) {
      throw failure(error);
    }
  }

  private async withFolder<T>(folderId: string, work: (client: ImapFlow) => Promise<T>): Promise<T> {
    return this.withClient(async (client) => {
      const lock = await client.getMailboxLock(folderId);
      try {
        return await work(client);
      } finally {
        lock.release();
      }
    });
  }

  async verify(): Promise<void> {
    const { settings, credentials } = this.options;
    await this.withClient((client) => client.noop());
    const ip = await this.address(settings.smtp.host);
    const transport = createTransport({
      host: ip,
      port: settings.smtp.port,
      secure: settings.smtp.security === 'tls',
      requireTLS: settings.smtp.security === 'starttls',
      tls: this.tls(settings.smtp.host),
      auth: { user: credentials.username, pass: credentials.password },
      connectionTimeout: 15_000,
      greetingTimeout: 10_000,
    });
    try {
      await transport.verify();
    } catch (error) {
      const code = (error as { code?: string }).code;
      throw code === 'EAUTH'
        ? new ConnectorError('auth', 'The sending server refused the login.')
        : new ConnectorError('unreachable', 'The sending server did not answer.');
    } finally {
      transport.close();
    }
  }

  folders(): Promise<Folder[]> {
    return this.withClient(async (client) => {
      const listed = await client.list({ statusQuery: { messages: true, unseen: true } });
      return listed
        .filter((entry) => !entry.flags.has('\\Noselect') && !entry.flags.has('\\NonExistent'))
        .map((entry) => ({
          id: entry.path,
          name: entry.name,
          role: roleOf(entry.path, entry.specialUse),
          unread: entry.status?.unseen ?? 0,
          total: entry.status?.messages ?? 0,
        }));
    });
  }

  messages(query: MessageQuery): Promise<Page<MessageSummary>> {
    return this.withFolder(query.folderId, async (client) => {
      const found = await client.search(
        {
          all: true,
          ...(query.unreadOnly ? { seen: false } : {}),
          ...(query.search ? { text: query.search } : {}),
        },
        { uid: true },
      );
      const before = query.cursor ? Number(query.cursor) : Number.POSITIVE_INFINITY;
      const older = (found || []).filter((uid) => uid < before).sort((a, b) => b - a);
      const chosen = older.slice(0, query.limit);
      if (chosen.length === 0) return { items: [], next: null };
      const fetched = await client.fetchAll(
        chosen.join(','),
        { uid: true, envelope: true, flags: true, internalDate: true, bodyStructure: true },
        { uid: true },
      );
      const byUid = new Map(fetched.map((message) => [message.uid, message]));
      const items = chosen.flatMap((uid) => {
        const message = byUid.get(uid);
        return message ? [this.summary(query.folderId, message)] : [];
      });
      const last = chosen[chosen.length - 1];
      return { items, next: older.length > chosen.length && last !== undefined ? String(last) : null };
    });
  }

  private summary(folderId: string, message: FetchMessageObject): MessageSummary {
    const envelope = message.envelope;
    const parts = inspectStructure(message.bodyStructure);
    return {
      id: String(message.uid),
      folderId,
      subject: envelope?.subject ?? '',
      from: address(envelope?.from?.[0] ?? {}),
      to: addresses(envelope?.to),
      receivedAt: instant(message.internalDate ?? envelope?.date),
      snippet: '',
      unread: !message.flags?.has('\\Seen'),
      flagged: message.flags?.has('\\Flagged') ?? false,
      hasAttachments: parts.attachments.length > 0,
    };
  }

  private async readPart(client: ImapFlow, uid: string, part: string): Promise<string> {
    const download = await client.download(uid, part, { uid: true, maxBytes: MAX_BODY_BYTES });
    if (!download.content) return '';
    const chunks: Buffer[] = [];
    for await (const chunk of download.content as AsyncIterable<Buffer | string>) {
      chunks.push(Buffer.from(chunk));
    }
    const bytes = Buffer.concat(chunks);
    try {
      return new TextDecoder(download.meta.charset ?? 'utf-8').decode(bytes);
    } catch {
      return new TextDecoder().decode(bytes);
    }
  }

  message(folderId: string, id: string): Promise<MessageDetail> {
    return this.withFolder(folderId, async (client) => {
      const message = await client.fetchOne(
        id,
        { uid: true, envelope: true, flags: true, internalDate: true, bodyStructure: true },
        { uid: true },
      );
      if (!message) throw new ConnectorError('not-found', 'The message does not exist.');
      const parts = inspectStructure(message.bodyStructure);
      const html = parts.html ? await this.readPart(client, id, parts.html) : null;
      const text = parts.text ? await this.readPart(client, id, parts.text) : html ? htmlToText(html) : '';
      const envelope = message.envelope;
      return {
        ...this.summary(folderId, message),
        snippet: snippetOf(text),
        cc: addresses(envelope?.cc),
        messageId: envelope?.messageId ?? null,
        text,
        html,
        attachments: parts.attachments.map((entry) => entry.info),
      };
    });
  }

  act(folderId: string, ids: readonly string[], action: MessageAction): Promise<void> {
    if (ids.length === 0) return Promise.resolve();
    const range = ids.join(',');
    return this.withFolder(folderId, async (client) => {
      const options = { uid: true };
      switch (action.type) {
        case 'mark-read':
          await client.messageFlagsAdd(range, ['\\Seen'], options);
          return;
        case 'mark-unread':
          await client.messageFlagsRemove(range, ['\\Seen'], options);
          return;
        case 'flag':
          await client.messageFlagsAdd(range, ['\\Flagged'], options);
          return;
        case 'unflag':
          await client.messageFlagsRemove(range, ['\\Flagged'], options);
          return;
        case 'move':
          await client.messageMove(range, action.folderId, options);
          return;
        case 'archive':
        case 'trash': {
          const wanted: FolderRole = action.type === 'archive' ? 'archive' : 'trash';
          const target = (await client.list()).find(
            (entry) => roleOf(entry.path, entry.specialUse) === wanted,
          );
          if (target) await client.messageMove(range, target.path, options);
          else if (action.type === 'trash') await client.messageDelete(range, options);
          else throw new ConnectorError('unsupported', 'The account has no archive folder.');
        }
      }
    });
  }

  async send(message: OutgoingMessage): Promise<void> {
    const { settings, credentials } = this.options;
    const ip = await this.address(settings.smtp.host);
    const raw = await composeRaw(message);
    const transport = createTransport({
      host: ip,
      port: settings.smtp.port,
      secure: settings.smtp.security === 'tls',
      requireTLS: settings.smtp.security === 'starttls',
      tls: this.tls(settings.smtp.host),
      auth: { user: credentials.username, pass: credentials.password },
      connectionTimeout: 15_000,
      greetingTimeout: 10_000,
      socketTimeout: 60_000,
    });
    try {
      await transport.sendMail({
        envelope: {
          from: message.from.email,
          to: [...message.to, ...message.cc, ...message.bcc].map((entry) => entry.email),
        },
        raw,
      });
    } catch (error) {
      const code = (error as { code?: string }).code;
      throw code === 'EAUTH'
        ? new ConnectorError('auth', 'The server refused the login.')
        : new ConnectorError('protocol', 'The server did not accept the message.');
    } finally {
      transport.close();
    }
    await this.keepSentCopy(raw);
  }

  private async keepSentCopy(raw: Buffer): Promise<void> {
    try {
      await this.withClient(async (client) => {
        const sent = (await client.list()).find((entry) => roleOf(entry.path, entry.specialUse) === 'sent');
        if (sent) await client.append(sent.path, raw, ['\\Seen']);
      });
    } catch {
      this.options.report?.('sent-copy-failed');
    }
  }

  async close(): Promise<void> {
    const client = this.client;
    this.client = null;
    if (!client) return;
    try {
      await client.logout();
    } catch {
      client.close();
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
