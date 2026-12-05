// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/account-provider.tsx
// Responsibility:   Implements account-provider.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as SQLite from 'expo-sqlite';
import { fetch as streamingFetch } from 'expo/fetch';
import { createContext, useContext } from 'react';
import { useToast } from '@nexus-mail/design-system/native-ui';
import {
  type AccessibleMailbox,
  type Collaboration,
  createCollaboration,
  describeError,
  deviceVault,
  type ExternalAccountsApi,
  type HumanError,
  forgetRememberedData,
  loadCategories,
  loadUserSettings,
  loadIdentities,
  MailAccount,
  MailRepository,
  mailboxWithRole,
  MessageOutbox,
  offlineCollaboration,
  startPushStream,
  wakeDue,
} from '@nexus-mail/client-core';
import {
  type CalendarFeed,
  type Category,
  DEFAULT_SETTINGS,
  type Identity,
  JmapNetworkError,
  type Mailbox,
  type UserSettings,
} from '@nexus-mail/jmap-client';
import { EncryptedStore, SyncEngine } from '@nexus-mail/sync';
import { BodyCache } from '../data/body-cache';
import { migrate, type SqlDatabase, SqliteStore } from '../data/sqlite-store';
import { publishWidget } from '../widgets/publish-widget';
import { endpoints, externalAccounts, mailTokens, serverProxy, signOut } from './auth';
import { installWebCrypto } from './crypto';
import { clearReminders } from '../push/reminders';
import { kv } from './kv';
import { deleteLocalKey, localKeySource } from './secure-values';
import { useUi } from './ui-context';

const POLL_MS = 30_000;
const ACCOUNT_KEY = 'account.id';
const SHARED_KEY = 'account.shared';
const SEALED_KEY = 'account.sealed';

/**
 * The local copy is sealed at rest (ADR-0099) with a key from Keychain / Keystore, made on first use and deleted at
 * sign-out. Each window of the key in memory is renewed with it, so a new sign-in never uses the old key.
 */
let sealing = deviceVault(localKeySource);
const sealer = {
  seal: (plain: string) => sealing.seal(plain),
  open: (sealed: string) => sealing.open(sealed),
};

/** The sealed store over a database of the phone; copies written before sealing are sealed once. */
async function openSealed(database: SqlDatabase, flag: string): Promise<EncryptedStore<SqliteStore>> {
  installWebCrypto();
  const store = new EncryptedStore(new SqliteStore(database), sealer);
  if (kv.getItem(flag) === null) {
    // Messages kept whole are a cache the server can fill again; the rest of the old copy is sealed in place.
    await database.execAsync('DELETE FROM bodies;');
    await store.sealExisting();
    kv.setItem(flag, '1');
  }
  return store;
}

export interface AccountServices {
  /** The mailbox shown: the person's own, or one delegated to them. Offline at start, it answers from the replica. */
  account: MailAccount;
  repository: MailRepository;
  /** The person's own account and replica, whichever mailbox is shown. */
  ownAccount: MailAccount;
  ownRepository: MailRepository;
  store: EncryptedStore<SqliteStore>;
  /** Messages written without a connection, kept until the server takes them. */
  outbox: MessageOutbox;
  /** Calendar, tasks, contacts and notes of the own mailbox, read from and written to the replica first. */
  collaboration: Collaboration;
  identities: readonly Identity[];
  mailboxes: readonly Mailbox[];
  unread: number;
  online: boolean;
  /** Messages waiting in the outbox. */
  waiting: number;
  /** Grows when synchronisation brought changes, so open lists load again. */
  revision: number;
  refresh: () => Promise<void>;
  /** The server refused the renewed token: back to the sign-in screen. */
  signedOut: () => void;
  /** Reaches the streaming `fetch` of the platform, for the assistant. */
  streamingFetch: typeof fetch;
  categories: readonly Category[];
  reloadCategories: () => void;
  /** Preferences of the person kept in the account (sending, calendar), the same in every client of theirs. */
  userSettings: UserSettings;
  reloadUserSettings: () => void;
  externalAccounts: ExternalAccountsApi;
  /** Mailboxes the session gives access to; more than one when somebody delegated theirs. */
  mailboxChoices: readonly AccessibleMailbox[];
  shownId: string;
  switchMailbox: (accountId: string) => void;
}

const AccountContext = createContext<AccountServices | null>(null);

export function useAccount(): AccountServices {
  const value = useContext(AccountContext);
  if (!value) throw new Error('useAccount must be used inside <AccountProvider>');
  return value;
}

interface Opened {
  account: MailAccount;
  repository: MailRepository;
  store: EncryptedStore<SqliteStore>;
  outbox: MessageOutbox;
  collaboration: Collaboration;
  identities: Identity[];
}

/** Calendars on the web are read through the server (ADR-0077): the phone never contacts their publisher itself. */
const feeds = { storage: kv, readFeed: (url: string) => serverProxy.calendarFeed(url) };

async function open(): Promise<Opened> {
  const database = await SQLite.openDatabaseAsync('nexus-mail.db');
  await migrate(database);
  const store = await openSealed(database, SEALED_KEY);
  const bodies = new BodyCache(database, Date.now, undefined, sealer);
  const outbox = new MessageOutbox(store);
  try {
    const account = await MailAccount.open(endpoints.sessionUrl, (force) => mailTokens.token(force));
    kv.setItem(ACCOUNT_KEY, account.mail.accountId);
    const identities = await loadIdentities(account, kv);
    const repository = new MailRepository(account.mail, new SyncEngine(account.mail, store), store, bodies);
    const collaboration = await createCollaboration(
      account.client,
      store,
      {
        calendar: await account.calendar().catch(() => null),
        contacts: await account.contacts().catch(() => null),
        notes: await account.notes(),
      },
      feeds,
    );
    return { account, repository, store, outbox, collaboration, identities };
  } catch (error) {
    const cachedAccount = kv.getItem(ACCOUNT_KEY);
    if (!(error instanceof JmapNetworkError) || cachedAccount === null) throw error;
    // Without a connection the app opens on the replica of the last session.
    const account = MailAccount.offline(endpoints.sessionUrl, cachedAccount);
    const repository = new MailRepository(account.mail, new SyncEngine(account.mail, store), store, bodies);
    repository.online = false;
    const identities = await loadIdentities(account, kv);
    return { account, repository, store, outbox, collaboration: offlineCollaboration(store, feeds), identities };
  }
}

function sharedDatabase(accountId: string): string {
  return `nexus-mail-shared-${accountId.replace(/[^A-Za-z0-9_-]/g, '_')}.db`;
}

function knownShared(): string[] {
  try {
    const parsed: unknown = JSON.parse(kv.getItem(SHARED_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((name): name is string => typeof name === 'string') : [];
  } catch {
    return [];
  }
}

/** The copy of a mailbox delegated to the person: mail only, in a database of its own. */
async function openShared(own: MailAccount, accountId: string) {
  const name = sharedDatabase(accountId);
  const names = new Set(knownShared());
  names.add(name);
  kv.setItem(SHARED_KEY, JSON.stringify([...names]));
  const database = await SQLite.openDatabaseAsync(name);
  await migrate(database);
  const store = await openSealed(database, `${SEALED_KEY}.${name}`);
  const account = own.forMailbox(accountId);
  const repository = new MailRepository(
    account.mail,
    new SyncEngine(account.mail, store),
    store,
    new BodyCache(database, Date.now, undefined, sealer),
  );
  repository.online = !account.offline;
  return { account, repository, store };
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
  const toast = useToast();
  const [opened, setOpened] = useState<Opened | null>(null);
  const [shared, setShared] = useState<{ id: string; account: MailAccount; repository: MailRepository } | null>(
    null,
  );
  const [wantedId, setWantedId] = useState<string | null>(null);
  const [problem, setProblem] = useState<HumanError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [mailboxes, setMailboxes] = useState<readonly Mailbox[]>([]);
  const [online, setOnline] = useState(true);
  const [waiting, setWaiting] = useState(0);
  const [revision, setRevision] = useState(0);
  const [categories, setCategories] = useState<readonly Category[]>([]);
  const [categoryVersion, setCategoryVersion] = useState(0);
  const [userSettings, setUserSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [settingsVersion, setSettingsVersion] = useState(0);
  const [settingsRead, setSettingsRead] = useState(false);
  const [mailboxChoices, setMailboxChoices] = useState<readonly AccessibleMailbox[]>([]);
  const busy = useRef(false);
  const again = useRef(false);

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

  useEffect(() => {
    if (!opened) return;
    let current = true;
    void (async () => {
      const feedList = await opened.account
        .settings()
        .then((api) => api.load())
        .then((loaded) => loaded.calendarFeeds)
        .catch(() => []);
      const { planner, people, notes } = opened.collaboration;
      await Promise.all([planner?.start(feedList), people?.start(), notes.start()]);
    })();
    void opened.account.accessibleMailboxes().then(
      (list) => {
        if (current) setMailboxChoices(list);
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [opened]);

  useEffect(() => {
    if (!opened) return;
    let current = true;
    void loadCategories(opened.account, kv).then(
      (list) => {
        if (current) setCategories(list);
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [opened, categoryVersion]);

  // Calendars from the web the person subscribed to (here or in another client) are read again when the list changes.
  const feedKey = settingsRead ? JSON.stringify(userSettings.calendarFeeds) : null;
  useEffect(() => {
    if (opened && feedKey !== null) void opened.collaboration.planner?.refreshFeeds(JSON.parse(feedKey) as CalendarFeed[]);
  }, [opened, feedKey]);

  useEffect(() => {
    if (!opened) return;
    let current = true;
    void loadUserSettings(opened.account, kv).then(
      (loaded) => {
        if (!current) return;
        setUserSettings(loaded);
        setSettingsRead(true);
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [opened, settingsVersion]);

  useEffect(() => {
    if (!opened || wantedId === null || wantedId === opened.account.mail.accountId) {
      setShared(null);
      return;
    }
    let current = true;
    void openShared(opened.account, wantedId).then(
      (value) => {
        if (current) setShared({ id: wantedId, account: value.account, repository: value.repository });
      },
      () => {
        if (current) setWantedId(null);
      },
    );
    return () => {
      current = false;
    };
  }, [opened, wantedId]);

  const shownRepository = shared?.repository ?? opened?.repository;
  const shownAccount = shared?.account ?? opened?.account;

  const refresh = useCallback(async () => {
    if (!opened || !shownRepository || !shownAccount) return;
    if (busy.current) {
      // A change announced during a round is not lost: the round runs once more when this one ends.
      again.current = true;
      return;
    }
    busy.current = true;
    try {
      const before = await opened.store.state('Email');
      await shownRepository.sync();
      const list = await shownRepository.mailboxes();
      setMailboxes(list);
      const reachable = shownRepository.online;
      setOnline(reachable);
      let changed = (await opened.store.state('Email')) !== before;
      if (reachable) {
        const woken = await wakeDue(shownAccount.mail, list, new Date()).catch(() => 0);
        if (woken > 0) {
          toast.show({ title: translator.t('tools.woken', { count: woken }) });
          changed = true;
        }
        const own = shownRepository === opened.repository ? list : await opened.repository.mailboxes();
        const drafts = mailboxWithRole(own, 'drafts');
        const sent = mailboxWithRole(own, 'sent');
        if (drafts && sent) {
          const result = await opened.outbox.flush(opened.account.mail, () => ({
            drafts: drafts.id,
            sent: sent.id,
          }));
          if (result.delivered.length > 0) {
            toast.show({ title: translator.t('offline.delivered', { count: result.delivered.length }), tone: 'success' });
            changed = true;
          }
        }
      }
      if (changed) setRevision((value) => value + 1);
      setWaiting(await opened.outbox.waiting());
      const parts = opened.collaboration;
      for (const part of [parts.planner, parts.people, parts.notes]) {
        if (!part) continue;
        if (part.snapshot().online !== reachable) await part.setOnline(reachable);
        else if (reachable) await part.sync();
      }
      // An account opened offline answers every request with a network error, so the round cannot tell that the server
      // is back; a probe of the session does, and the app then opens the account again.
      if (opened.account.offline)
        void MailAccount.open(endpoints.sessionUrl, (force) => mailTokens.token(force)).then(
          () => {
            setAttempt((value) => value + 1);
          },
          () => undefined,
        );
    } finally {
      busy.current = false;
      if (again.current) {
        again.current = false;
        void refresh();
      }
    }
  }, [opened, shownRepository, shownAccount, toast, translator]);

  // The server announces a change at once (JMAP push over a stream kept open while the app is in front), so the other
  // client's change shows within seconds; the round every 30 s below stays as the fallback when the stream is down.
  useEffect(() => {
    if (!opened || opened.account.offline) return undefined;
    let stop: (() => void) | null = null;
    let cancelled = false;
    void MailAccount.open(
      endpoints.sessionUrl,
      (force) => mailTokens.token(force),
      streamingFetch as unknown as typeof fetch,
    ).then(
      (stream) => {
        if (cancelled) return;
        stop = startPushStream(stream.client, {
          types: '*',
          onChange: () => {
            void refresh();
          },
          // A stream that breaks starts a round at once: without a connection the screens show it within seconds.
          onConnection: () => {
            void refresh();
          },
        });
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [opened, refresh]);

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
      opened && shownRepository && shownAccount
        ? {
            account: shownAccount,
            repository: shownRepository,
            ownAccount: opened.account,
            ownRepository: opened.repository,
            store: opened.store,
            outbox: opened.outbox,
            collaboration: opened.collaboration,
            identities: opened.identities,
            mailboxes,
            unread,
            online,
            waiting,
            revision,
            refresh,
            signedOut,
            streamingFetch: streamingFetch as unknown as typeof fetch,
            categories,
            reloadCategories: () => {
              setCategoryVersion((count) => count + 1);
            },
            userSettings,
            reloadUserSettings: () => {
              setSettingsVersion((count) => count + 1);
            },
            externalAccounts,
            mailboxChoices,
            shownId: shownAccount.mail.accountId,
            switchMailbox: (accountId) => {
              setMailboxes([]);
              setWantedId(accountId);
            },
          }
        : null,
    [
      opened,
      shownRepository,
      shownAccount,
      mailboxes,
      unread,
      online,
      waiting,
      revision,
      refresh,
      signedOut,
      categories,
      userSettings,
      mailboxChoices,
    ],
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
export async function forgetAccount(store: EncryptedStore<SqliteStore>): Promise<void> {
  await store.inner.wipe();
  // Reminders scheduled with the system are made of the calendar that was just wiped.
  await clearReminders().catch(() => undefined);
  // The key goes with the copy; a new sign-in makes a new one, and the key held in memory is renewed with it.
  await deleteLocalKey();
  sealing = deviceVault(localKeySource);
  kv.removeItem(SEALED_KEY);
  const id = kv.getItem(ACCOUNT_KEY);
  if (id !== null) {
    forgetRememberedData(kv, id);
  }
  kv.removeItem(ACCOUNT_KEY);
  for (const name of knownShared()) {
    await SQLite.deleteDatabaseAsync(name).catch(() => undefined);
    kv.removeItem(`${SEALED_KEY}.${name}`);
  }
  kv.removeItem(SHARED_KEY);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
