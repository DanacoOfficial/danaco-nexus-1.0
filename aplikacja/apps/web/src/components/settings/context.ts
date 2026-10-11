import type {
  AppPasswordsApi,
  Identity,
  MailApi,
  Mailbox,
  SharingApi,
  TemplatesApi,
  UserSettings,
} from '@nexus-mail/jmap-client';
import type { OutboxEntry } from '@nexus-mail/sync';
import type { AssistantPolicyApi } from '../../client/assistant-policy';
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
  assistantPolicy?: AssistantPolicyApi;
  /** Deletes the local copy of the mailbox kept for offline use. */
  clearLocalCopy: () => Promise<void>;
  online: boolean;
  /** Address of the mailbox settings of the account (addresses, aliases), when the deployment has them. */
  accountSettingsUrl?: string;
  /** Leaves the settings for the mail screen. */
  onClose: () => void;
}
