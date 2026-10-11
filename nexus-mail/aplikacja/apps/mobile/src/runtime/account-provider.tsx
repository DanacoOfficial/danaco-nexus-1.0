import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as SQLite from 'expo-sqlite';
import { fetch as streamingFetch } from 'expo/fetch';
import { createContext, useContext } from 'react';
import { describeError, type HumanError, MailAccount, mailboxWithRole } from '@nexus-mail/client-core';
import { type Identity, JmapNetworkError, type Mailbox } from '@nexus-mail/jmap-client';
import { SyncEngine } from '@nexus-mail/sync';
import { BodyCache } from '../data/body-cache';
import { MailRepository } from '../data/mail-repository';
import { offlineBackend } from '../data/offline-backend';
import { migrate, SqliteStore } from '../data/sqlite-store';
import { publishWidget } from '../widgets/publish-widget';
import { endpoints, mailTokens, signOut } from './auth';
import { kv } from './kv';
import { useUi } from './ui-context';

const POLL_MS = 30_000;
const IDENTITIES_KEY = 'account.identities';
const ACCOUNT_KEY = 'account.id';

export interface AccountServices {
  /** Null while the app works from the replica because the server could not be reached at start. */
  account: MailAccount | null;
  repository: MailRepository;
  store: SqliteStore;
  identities: readonly Identity[];
  mailboxes: readonly Mailbox[];
  unread: number;
  online: boolean;
  /** Grows when synchronisation brought changes, so open lists load again. */
  revision: number;
  refresh: () => Promise<void>;
  /** The server refused the renewed token: back to the sign-in screen. */
  signedOut: () => void;
  /** Reaches the streaming `fetch` of the platform, for the assistant. */
  streamingFetch: typeof fetch;
}

const AccountContext = createContext<AccountServices | null>(null);

export function useAccount(): AccountServices {
  const value = useContext(AccountContext);
  if (!value) throw new Error('useAccount must be used inside <AccountProvider>');
  return value;
}

interface Opened {
  account: MailAccount | null;
  repository: MailRepository;
  store: SqliteStore;
  identities: Identity[];
}

async function open(): Promise<Opened> {
  const database = await SQLite.openDatabaseAsync('nexus-mail.db');
  await migrate(database);
  const store = new SqliteStore(database);
  const bodies = new BodyCache(database);
  try {
    const account = await MailAccount.open(endpoints.sessionUrl, (force) => mailTokens.token(force));
    kv.setItem(ACCOUNT_KEY, account.mail.accountId);
    const identities = (await account.mail.identities()).list;
    kv.setItem(IDENTITIES_KEY, JSON.stringify(identities));
    const repository = new MailRepository(account.mail, new SyncEngine(account.mail, store), store, bodies);
    return { account, repository, store, identities };
  } catch (error) {
    const cachedAccount = kv.getItem(ACCOUNT_KEY);
    if (!(error instanceof JmapNetworkError) || cachedAccount === null) throw error;
    // Without a connection the app opens on the replica of the last session.
    const backend = offlineBackend(cachedAccount);
    const repository = new MailRepository(backend, new SyncEngine(backend, store), store, bodies);
    repository.online = false;
    const identities = JSON.parse(kv.getItem(IDENTITIES_KEY) ?? '[]') as Identity[];
    return { account: null, repository, store, identities };
  }
}

/** Opens the account and its local replica once the person is signed in, and keeps them synchronised. */
export function AccountProvider({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: (state: { problem: HumanError | null; retry: () => void }) => ReactNode;
}) {
  const { translator } = useUi();
  const [opened, setOpened] = useState<Opened | null>(null);
  const [problem, setProblem] = useState<HumanError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [mailboxes, setMailboxes] = useState<readonly Mailbox[]>([]);
  const [online, setOnline] = useState(true);
  const [revision, setRevision] = useState(0);
  const busy = useRef(false);

  useEffect(() => {
    let current = true;
    open().then(
      (value) => {
        if (!current) return;
        setProblem(null);
        setOpened(value);
      },
      (error: unknown) => {
        const human = describeError(error);
        if (human.signIn) void signOut();
        if (current) setProblem(human);
      },
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  const refresh = useCallback(async () => {
    if (!opened || busy.current) return;
    busy.current = true;
    try {
      const before = await opened.store.state('Email');
      await opened.repository.sync();
      const list = await opened.repository.mailboxes();
      setMailboxes(list);
      setOnline(opened.repository.online);
      if ((await opened.store.state('Email')) !== before) setRevision((value) => value + 1);
      // An account that was opened offline gets its server connection back as soon as the server answers.
      if (opened.account === null && opened.repository.online) setAttempt((value) => value + 1);
    } finally {
      busy.current = false;
    }
  }, [opened]);

  useEffect(() => {
    if (!opened) return;
    void refresh();
    const timer = setInterval(() => void refresh(), POLL_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [opened, refresh]);

  const unread = mailboxWithRole(mailboxes, 'inbox')?.unreadEmails ?? 0;
  useEffect(() => {
    void publishWidget({
      unread,
      labels: { unread: translator.t('widget.unread'), compose: translator.t('widget.compose') },
    }).catch(() => undefined);
  }, [unread, translator]);

  const signedOut = useCallback(() => {
    void signOut();
  }, []);

  const value = useMemo<AccountServices | null>(
    () =>
      opened
        ? {
            account: opened.account,
            repository: opened.repository,
            store: opened.store,
            identities: opened.identities,
            mailboxes,
            unread,
            online,
            revision,
            refresh,
            signedOut,
            streamingFetch: streamingFetch as unknown as typeof fetch,
          }
        : null,
    [opened, mailboxes, unread, online, revision, refresh, signedOut],
  );

  if (!value)
    return (
      <>
        {fallback({
          problem,
          retry: () => {
            setAttempt((count) => count + 1);
          },
        })}
      </>
    );
  return <AccountContext value={value}>{children}</AccountContext>;
}

/** What the person does after sign-out: nothing of the account stays on the phone. */
export async function forgetAccount(store: SqliteStore): Promise<void> {
  await store.wipe();
  kv.removeItem(ACCOUNT_KEY);
  kv.removeItem(IDENTITIES_KEY);
  kv.removeItem('push.registration');
}
