// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/app-context.tsx
// Responsibility:   Implements app-context.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createContext, type ReactNode, type RefObject, useContext } from 'react';
import type {
  AccessibleMailbox,
  ClientTranslator,
  Collaboration,
  ComposeSeed,
  ExternalAccountsApi,
  MailAccount,
} from '@nexus-mail/client-core';
import type { ShortcutAction } from '@nexus-mail/domain';
import type { Category, Identity, Mailbox, NoteLink, UserSettings } from '@nexus-mail/jmap-client';
import type { Replica } from './data/replica.js';
import type { Settings } from './settings.js';

/** What every screen of the signed-in app needs: the account, texts, settings and the ways to leave the screen. */
export interface AppServices {
  /** The mailbox shown: the person's own, or one delegated to them. */
  account: MailAccount;
  /** The copy of the shown mailbox on this computer: mail and the outbox. */
  replica: Replica;
  /** Calendar, tasks, contacts and notes of the person's own mailbox (a delegated mailbox has only mail). */
  collaboration: Collaboration;
  /** The person's own account, whichever mailbox is shown. */
  ownAccount: MailAccount;
  translator: ClientTranslator;
  settings: Settings;
  changeSettings: (patch: Partial<Settings>) => void;
  /** The address the person signs in with, to recognise their own entries in invitations. */
  ownAddress: string;
  identities: readonly Identity[];
  mailboxes: readonly Mailbox[];
  refreshMailboxes: () => void;
  /** Grows whenever the server reports changed mail (push), so open lists load again. */
  mailRevision: number;
  /** False while the server cannot be reached and the app works from its copy. */
  online: boolean;
  /** Accounts at other providers (routes of the control plane, Home token). */
  externalAccounts: ExternalAccountsApi;
  /** Categories of the person, kept in the account settings. */
  categories: readonly Category[];
  reloadCategories: () => void;
  /** Preferences of the person kept in the account (sending, calendar), the same in every client of theirs. */
  userSettings: UserSettings;
  reloadUserSettings: () => void;
  /** Mailboxes the session gives access to; more than one when somebody delegated theirs. */
  mailboxChoices: readonly AccessibleMailbox[];
  switchMailbox: (accountId: string) => void;
  openCompose: (seed: ComposeSeed) => void;
  /** The mail screen, while it is shown, takes the shortcuts that act on messages and folders. */
  mailShortcuts: RefObject<((action: ShortcutAction) => void) | null>;
  /** Text the mail screen should search for when it is shown next (a link from a note). */
  pendingMailSearch: RefObject<string | null>;
  /** Opens what a note is linked to: the message in the mail screen, the event in the calendar. */
  openNoteLink: (link: NoteLink) => void;
  /** The session is over (the server refused a renewed token). */
  signedOut: () => void;
  signOut: () => void;
}

const Context = createContext<AppServices | null>(null);

export function AppServicesProvider({ value, children }: { value: AppServices; children: ReactNode }) {
  return <Context value={value}>{children}</Context>;
}

export function useApp(): AppServices {
  const value = useContext(Context);
  if (!value) throw new Error('useApp must be used inside <AppServicesProvider>');
  return value;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
