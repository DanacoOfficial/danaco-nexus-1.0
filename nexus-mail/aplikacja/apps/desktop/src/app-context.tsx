import { createContext, type ReactNode, useContext } from 'react';
import type { ClientTranslator, MailAccount } from '@nexus-mail/client-core';
import type { Identity, Mailbox } from '@nexus-mail/jmap-client';
import type { ComposeSeed } from '@nexus-mail/client-core';
import type { Settings } from './settings.js';

/** What every screen of the signed-in app needs: the account, texts, settings and the ways to leave the screen. */
export interface AppServices {
  account: MailAccount;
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
  openCompose: (seed: ComposeSeed) => void;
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
