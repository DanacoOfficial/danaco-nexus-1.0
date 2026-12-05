// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/types.ts
// Responsibility:   Implements types.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
export type ExternalAccountKind = 'imap' | 'gmail' | 'microsoft' | 'ews';

export type FolderRole = 'inbox' | 'sent' | 'drafts' | 'trash' | 'junk' | 'archive';

export interface Folder {
  /** Opaque identifier, valid only with the account it came from. */
  id: string;
  name: string;
  role: FolderRole | null;
  unread: number;
  total: number;
}

export interface Address {
  name?: string;
  email: string;
}

export interface MessageSummary {
  id: string;
  folderId: string;
  subject: string;
  from: Address | null;
  to: Address[];
  /** ISO 8601 instant. */
  receivedAt: string;
  snippet: string;
  unread: boolean;
  flagged: boolean;
  hasAttachments: boolean;
}

export interface AttachmentInfo {
  name: string;
  contentType: string;
  size: number;
}

export interface MessageDetail extends MessageSummary {
  cc: Address[];
  messageId: string | null;
  text: string;
  /** Untrusted HTML exactly as sent; the client sanitizes it before display. */
  html: string | null;
  attachments: AttachmentInfo[];
}

export interface Page<T> {
  items: T[];
  /** Opaque cursor of the next page; null at the end. */
  next: string | null;
}

export interface MessageQuery {
  folderId: string;
  cursor?: string | undefined;
  limit: number;
  search?: string | undefined;
  unreadOnly?: boolean | undefined;
}

export type MessageAction =
  | { type: 'mark-read' }
  | { type: 'mark-unread' }
  | { type: 'flag' }
  | { type: 'unflag' }
  | { type: 'archive' }
  | { type: 'trash' }
  | { type: 'move'; folderId: string };

export interface OutgoingMessage {
  from: Address;
  to: Address[];
  cc: Address[];
  bcc: Address[];
  subject: string;
  text: string;
  html?: string;
  inReplyTo?: string;
  references?: string[];
}

/** What every adapter offers, whatever the protocol behind it. */
export interface MailProvider {
  /** Checks the login (and the sending server) without reading mail; adapters without it use `folders`. */
  verify?(): Promise<void>;
  folders(): Promise<Folder[]>;
  messages(query: MessageQuery): Promise<Page<MessageSummary>>;
  message(folderId: string, id: string): Promise<MessageDetail>;
  act(folderId: string, ids: readonly string[], action: MessageAction): Promise<void>;
  send(message: OutgoingMessage): Promise<void>;
  close(): Promise<void>;
}

export type ConnectorErrorCode =
  | 'auth'
  | 'unreachable'
  | 'unsupported'
  | 'not-found'
  | 'rate-limited'
  | 'protocol'
  | 'forbidden-host'
  | 'not-configured';

/** Failure of a mail provider; the message never carries mail content, addresses or credentials. */
export class ConnectorError extends Error {
  constructor(
    readonly code: ConnectorErrorCode,
    message: string,
    /** HTTP status of the provider's answer, when the failure came from one. */
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ConnectorError';
  }
}

export interface ServerEndpoint {
  host: string;
  port: number;
  /** Cleartext connections are never offered. */
  security: 'tls' | 'starttls';
}

export type CredentialUpdate = (credentials: StoredCredentials) => Promise<void>;

export interface PasswordCredentials {
  kind: 'password';
  username: string;
  password: string;
}

export interface OAuthCredentials {
  kind: 'oauth';
  provider: 'google' | 'microsoft';
  refreshToken: string;
  accessToken?: string;
  /** Epoch milliseconds at which the access token stops being valid. */
  expiresAt?: number;
  scope: string;
}

export type StoredCredentials = PasswordCredentials | OAuthCredentials;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
