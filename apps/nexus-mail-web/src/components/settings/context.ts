// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/context.ts
// Responsibility:   Implements context.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type {
  AppPasswordsApi,
  Calendar,
  Identity,
  MailApi,
  Mailbox,
  SharingApi,
  TemplatesApi,
  UserSettings,
} from '@nexus-mail/jmap-client';
import type { OutboxEntry } from '@nexus-mail/sync';
import type { ExternalAccountsApi } from '../../client/external-accounts';
import type { QueuedMessage } from '../compose-panel';
import type { FolderActions } from '../folder-manager';
import type { MessageKey } from '../../i18n/messages';

export interface NotificationsView {
  supported: boolean;
  state: 'enabled' | 'denied' | 'unsupported' | 'off';
  enable: () => void;
}

export interface OutboxView {
  list: () => Promise<OutboxEntry<QueuedMessage>[]>;
  retry: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

/** Everything the settings sections need from the app. */
export interface SettingsContext {
  t: Record<MessageKey, string>;
  locale: string;
  email: string;
  settings: UserSettings;
  settingsError: boolean;
  updateSettings: (change: Partial<UserSettings>) => Promise<void>;
  mail: MailApi;
  sharing: SharingApi | null;
  templates: TemplatesApi;
  appPasswords: AppPasswordsApi;
  mailboxes: readonly Mailbox[];
  folderActions: FolderActions;
  identities: () => Promise<Identity[]>;
  notifications: NotificationsView;
  outbox: OutboxView;
  external?: ExternalAccountsApi;
  /** Deletes the local copy of the mailbox kept for offline use. */
  clearLocalCopy: () => Promise<void>;
  online: boolean;
  /** The mailbox that holds the encryption keys of the person (their own, also while a delegated one is shown). */
  keyAccountId?: string;
  /** Host that programs outside Nexus connect to (IMAP, SMTP, CalDAV, CardDAV). */
  connectHost: string;
  /** Zone of the calendar screens: the chosen one or the zone of the device. */
  zone: string;
  /** The calendars of the person, for the settings that name one. */
  calendars: readonly Calendar[];
  /** Address of the mailbox settings of the account (addresses, aliases), when the deployment has them. */
  accountSettingsUrl?: string;
  /** Leaves the settings for the mail screen. */
  onClose: () => void;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
