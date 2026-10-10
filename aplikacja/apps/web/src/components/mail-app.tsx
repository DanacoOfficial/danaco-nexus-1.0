'use client';

import { MessageList } from '@nexus-mail/design-system/web';
import {
  AppPasswordsApi,
  CalendarApi,
  ContactsApi,
  contactName,
  type Email,
  JmapClient,
  MailApi,
  NotesApi,
  reconnectDelay,
  subscribe,
  WebPushApi,
} from '@nexus-mail/jmap-client';
import { desktopNotifier, mailChanged } from '../client/desktop-notifications';
import { browserPush, enableNotifications, type NotificationsResult } from '../client/notifications';
import { IndexedDbStore, SyncEngine } from '@nexus-mail/sync';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Composer } from '../client/composer';
import { MailController } from '../client/mail-controller';
import { INITIAL_STATE } from '../client/mail-state';
import { type Locale, messages } from '../i18n/messages';
import { AgendaPanel } from './agenda-panel';
import { AppPasswordsPanel } from './app-passwords-panel';
import { AssistantPanel } from './assistant-panel';
import { ComposePanel, type ComposeSeed } from './compose-panel';
import { ContactsPanel } from './contacts-panel';
import { NotesPanel } from './notes-panel';
import { ReaderPane } from './reader-pane';
import { RulesPanel } from './rules-panel';
import { ShortcutsHelp } from './shortcuts-help';
import { TasksPanel } from './tasks-panel';
import { UnifiedPanel } from './unified-panel';
import { unifiedInbox } from '../client/unified-inbox';
import { Sidebar } from './sidebar';
import { ThemeSwitcher } from './theme-switcher';
import { VacationPanel } from './vacation-panel';

export interface MailAppProps {
  email: string;
  name: string;
  locale: Locale;
  /** The deployment has an assistant service (ADR-0024). */
  assistant?: boolean;
  /** Mailbox settings (addresses, aliases, domains) on the same host. */
  settingsUrl?: string;
}

/** Adds an event proposed by the assistant to the default calendar, after the user confirmed it. */
export async function addProposedEvent(
  calendar: Pick<CalendarApi, 'calendars' | 'save'>,
  event: { title: string; start: string; durationMinutes: number },
  timeZone: string,
): Promise<void> {
  const calendars = await calendar.calendars();
  const target = calendars.find((entry) => entry.isDefault) ?? calendars[0];
  if (!target) throw new Error('no calendar');
  await calendar.save({
    calendarIds: { [target.id]: true },
    title: event.title,
    start: event.start.slice(0, 19),
    timeZone,
    duration: `PT${String(event.durationMinutes)}M`,
  });
}

interface Ready {
  controller: MailController;
  api: MailApi;
  /** Contacts for address suggestions; null when the server offers none. */
  contacts: ContactsApi | null;
  /** Calendar of the account; null when the server offers none. */
  calendar: CalendarApi | null;
  notes: NotesApi;
  /** Passwords for mail programs without OpenID Connect. */
  appPasswords: AppPasswordsApi;
  /** The user's own account and the mailboxes shared with the user. */
  mailAccounts: { id: string; name: string; personal: boolean }[];
  /** The combined inbox of every account above. */
  unified: () => ReturnType<typeof unifiedInbox>;
  /** Mail notifications while the webmail is closed (Web Push). */
  push: WebPushApi;
  stop: () => void;
  /** Sign-out: closes the replica and deletes the local copy of every account above. */
  forget: () => Promise<void>;
}

const RESYNC = 'resync';

/**
 * Keeps the push stream open: a stream that ends or cannot open is retried with back-off, and
 * `onReconnected` runs after each successful reconnect. Returns the function that stops it.
 */
export function keepSubscribed(
  open: (onClose: () => void) => Promise<() => void>,
  onReconnected: () => void,
  delay: (attempt: number) => number = reconnectDelay,
): () => void {
  let stopped = false;
  let attempt = 0;
  let close: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function retry() {
    close = null;
    if (!stopped) timer = setTimeout(connect, delay(attempt++));
  }
  function connect() {
    open(retry).then((stream) => {
      if (stopped) {
        stream();
        return;
      }
      close = stream;
      if (attempt > 0) onReconnected();
      attempt = 0;
    }, retry);
  }
  connect();
  return () => {
    stopped = true;
    clearTimeout(timer);
    close?.();
  };
}

/**
 * Settles once the deletion is done or queued: a database still open in another tab is
 * deleted when that tab closes, and a failed local cleanup must not block signing out.
 */
export function deleteReplica(factory: IDBFactory, name: string): Promise<void> {
  return new Promise((resolve) => {
    const deleting = factory.deleteDatabase(name);
    deleting.onsuccess = () => {
      resolve();
    };
    deleting.onerror = () => {
      resolve();
    };
    deleting.onblocked = () => {
      resolve();
    };
  });
}

/** "Name <address>" entries of the cards matching the typed text. */
export async function suggestAddresses(
  contacts: Pick<ContactsApi, 'search'>,
  text: string,
): Promise<string[]> {
  const cards = await contacts.search(text, 10);
  return cards.flatMap((card) =>
    Object.values(card.emails ?? {}).map((entry) => {
      const name = contactName({ name: card.name ?? null });
      return name ? `${name} <${entry.address}>` : entry.address;
    }),
  );
}

/** Connects the browser to the BFF (ADR-0021): same-origin JMAP, push over SSE, IndexedDB replica. */
/** Data types of the calendar and contacts panels, refreshed when another device changes them. */
const COLLABORATION_TYPES = ['CalendarEvent', 'Calendar', 'ContactCard', 'AddressBook'];

async function connect(
  accountId: string | undefined,
  onCollaboration: () => void,
  onMail: () => void,
): Promise<Ready> {
  const client = new JmapClient({
    sessionUrl: `${window.location.origin}/.well-known/jmap`,
    sameOrigin: true,
    headers: { 'x-requested-with': 'nexus' },
  });
  const api = accountId ? new MailApi(client, accountId) : await MailApi.open(client);
  const mailAccounts = await client.accounts();
  const unified = () =>
    unifiedInbox(
      mailAccounts.map((account) => ({ api: new MailApi(client, account.id), name: account.name })),
    );
  const store = await IndexedDbStore.open(indexedDB, api.accountId);
  const controller = new MailController(api, new SyncEngine(api, store));
  const contacts = await ContactsApi.open(client).catch(() => null);
  const calendar = await CalendarApi.open(client).catch(() => null);
  await controller.start();
  // Push is an improvement, not a precondition: the mailbox shows as soon as it is loaded and the
  // stream attaches in the background (a stream that cannot open does not block the interface).
  const stop = keepSubscribed(
    (onClose) =>
      subscribe(client, {
        types: ['Email', 'Mailbox', 'EmailSubmission', ...COLLABORATION_TYPES],
        onStateChange: (change) => {
          void controller.onStateChange(change);
          const types = Object.values(change.changed).flatMap((states) => Object.keys(states));
          if (types.some((type) => COLLABORATION_TYPES.includes(type))) onCollaboration();
          if (mailChanged(change.changed)) onMail();
        },
        onClose,
      }),
    () => {
      // Changes made while the stream was down: a state unlike the stored one makes the engine catch up.
      const changed = { [api.accountId]: { Email: RESYNC, Mailbox: RESYNC } };
      void controller.onStateChange({ '@type': 'StateChange', changed });
      onCollaboration();
    },
  );
  return {
    controller,
    api,
    contacts,
    calendar,
    notes: new NotesApi(client, api.accountId),
    appPasswords: new AppPasswordsApi(client, api.accountId),
    mailAccounts,
    unified,
    push: new WebPushApi(client),
    stop,
    forget: async () => {
      stop();
      store.close();
      const ids = new Set([api.accountId, ...mailAccounts.map((account) => account.id)]);
      await Promise.all([...ids].map((id) => deleteReplica(indexedDB, IndexedDbStore.databaseName(id))));
    },
  };
}

const noop = () => () => undefined;

export function MailApp({ email, name, locale, assistant = false, settingsUrl }: MailAppProps) {
  const t = messages(locale);
  const [ready, setReady] = useState<Ready | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [compose, setCompose] = useState<ComposeSeed | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [vacationOpen, setVacationOpen] = useState(false);
  const [appPasswordsOpen, setAppPasswordsOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [agendaOpen, setAgendaOpen] = useState(false);
  const [contactsOpen, setContactsOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  /** The conversation the assistant panel works on; null when it is closed. */
  const [assistantFor, setAssistantFor] = useState<Email[] | null>(null);
  /** The account shown; undefined is the user's own. */
  const [accountId, setAccountId] = useState<string | undefined>(undefined);
  const [unifiedOpen, setUnifiedOpen] = useState(false);
  /** Bumped when calendars or contacts change elsewhere, so open panels load again. */
  const [revision, setRevision] = useState(0);
  const [notifications, setNotifications] = useState<NotificationsResult | 'off'>('off');
  const pushBrowser = useMemo(() => browserPush(), []);

  useEffect(() => {
    let active: Ready | null = null;
    let cancelled = false;
    const notify = desktopNotifier(window as never);
    connect(
      accountId,
      () => {
        setRevision((current) => current + 1);
      },
      () => {
        // The desktop window has no Web Push; a hidden window announces new mail natively.
        if (notify && document.hidden) notify('Nexus Mail', t.newMailNotification);
      },
    )
      .then((connection) => {
        if (cancelled) connection.stop();
        else {
          active = connection;
          setReady(connection);
        }
      })
      .catch((error: unknown) => {
        if ((error as { status?: number }).status === 401) window.location.assign('/auth/login');
        else setFailure(error instanceof Error ? error.message : String(error));
      });
    return () => {
      cancelled = true;
      active?.stop();
    };
  }, [accountId, t.newMailNotification]);

  // Subscriptions expire after a week; a user who already allowed notifications renews on each visit.
  useEffect(() => {
    if (!ready || !pushBrowser || Notification.permission !== 'granted') return;
    enableNotifications(ready.push, pushBrowser, 'nexus-web').then(setNotifications, () => {
      setNotifications('unsupported');
    });
  }, [ready, pushBrowser]);

  const controller = ready?.controller;
  const state = useSyncExternalStore(
    controller?.subscribe ?? noop,
    controller?.snapshot ?? (() => INITIAL_STATE),
    () => INITIAL_STATE,
  );
  const now = useMemo(() => new Date(), [state.ids]);
  const summaries = useMemo(
    () => state.ids.map((id) => state.emails[id]).filter((entry) => entry !== undefined),
    [state.ids, state.emails],
  );

  // A composer remembers the draft it saves, so each compose window gets its own and keeps it while
  // mailbox counts change; a new window (a new seed object) starts a new composer and a new draft.
  const draftsId = controller?.mailbox('drafts')?.id;
  const sentId = controller?.mailbox('sent')?.id;
  const composeWindow = useRef(0);
  const composeKey = useMemo(() => (compose ? ++composeWindow.current : 0), [compose]);
  const composer = useMemo(
    () => (ready && draftsId && sentId ? new Composer(ready.api, { drafts: draftsId, sent: sentId }) : null),
    [ready, draftsId, sentId, composeKey],
  );

  const loadIdentities = useCallback(
    () => (controller ? controller.identities() : Promise.resolve([])),
    [controller],
  );

  // Invitations name a mailbox address, which may differ from the sign-in address.
  const [addresses, setAddresses] = useState<readonly string[]>([email]);
  useEffect(() => {
    if (!agendaOpen) return;
    loadIdentities().then(
      (identities) => {
        setAddresses([email, ...identities.map((identity) => identity.email)]);
      },
      () => undefined,
    );
  }, [agendaOpen, email, loadIdentities]);

  const keyDown = useCallback(
    (event: KeyboardEvent) => {
      if (
        !controller ||
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      )
        return;
      if (event.key === 'c') setCompose({});
      else if (event.key === 'e') void controller.moveToRole('archive');
      else if (event.key === '#' || event.key === 'Delete') void controller.moveToRole('trash');
      else if (event.key === 's') void controller.toggleFlag();
      else if (event.key === '?') setHelpOpen(true);
      else if (event.key === '/') {
        event.preventDefault();
        document.getElementById('nm-search')?.focus();
      }
    },
    [controller],
  );
  useEffect(() => {
    window.addEventListener('keydown', keyDown);
    return () => {
      window.removeEventListener('keydown', keyDown);
    };
  }, [keyDown]);

  if (failure) {
    return (
      <main className="grid h-full place-items-center p-8 text-center">
        <p role="alert">
          {t.error}: {failure}
        </p>
      </main>
    );
  }

  const activeEmail = state.active ? state.emails[state.active] : undefined;

  return (
    <div className="grid h-full grid-cols-[260px_minmax(320px,420px)_1fr] bg-canvas max-lg:grid-cols-[1fr]">
      <Sidebar
        t={t}
        mailboxes={state.mailboxes}
        current={state.mailboxId}
        onOpen={(id) => void controller?.openMailbox(id)}
        onCompose={() => {
          setCompose({});
        }}
        onDrop={(ids, target) => void controller?.move(target, ids)}
      />
      <section className="flex min-h-0 flex-col border-x border-line bg-surface" aria-label={t.list}>
        <form
          role="search"
          className="flex items-center gap-2 border-b border-line p-3"
          onSubmit={(event) => {
            event.preventDefault();
            const query = new FormData(event.currentTarget).get('q');
            void controller?.search(typeof query === 'string' ? query : '');
          }}
        >
          <label className="nm-sr-only" htmlFor="nm-search">
            {t.search}
          </label>
          <input
            id="nm-search"
            name="q"
            type="search"
            placeholder={t.search}
            title={t.searchHint}
            className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-ink"
          />
        </form>
        {!state.online ? (
          <p role="status" className="bg-subtle px-3 py-2 text-muted">
            {t.offline}
          </p>
        ) : null}
        {state.rejected > 0 ? (
          <p role="status" className="flex items-center justify-between gap-2 bg-subtle px-3 py-2">
            <span>{t.changesRejected}</span>
            <button
              type="button"
              aria-label={t.close}
              onClick={() => {
                controller?.dismissRejected();
              }}
            >
              ×
            </button>
          </p>
        ) : null}
        {state.error ? (
          <p role="alert" className="px-3 py-2 text-danger">
            {t.error}: {state.error}
          </p>
        ) : null}
        <div className="min-h-0 flex-1">
          <MessageList
            messages={summaries}
            selected={state.selected}
            active={state.active}
            now={now}
            locale={locale === 'en' ? 'en-US' : 'pl-PL'}
            labels={{
              list: t.list,
              noSubject: t.noSubject,
              unread: t.unread,
              flagged: t.flagged,
              attachment: t.attachment,
              empty: state.loading ? t.loading : t.empty,
            }}
            onOpen={(id) => void controller?.open(id)}
            onSelectionChange={(selection) => controller?.select(selection)}
            onEndReached={() => void controller?.loadMore()}
            onDragStart={(ids, event) => {
              event.dataTransfer.setData('application/x-nexus-emails', JSON.stringify(ids));
              event.dataTransfer.effectAllowed = 'move';
            }}
          />
        </div>
      </section>
      <main className="flex min-h-0 flex-col max-lg:hidden">
        <header className="flex items-center justify-end gap-3 border-b border-line bg-surface px-4 py-2">
          {ready && ready.mailAccounts.length > 1 ? (
            <label className="flex items-center gap-2">
              <span className="nm-sr-only">{t.account}</span>
              <select
                className="rounded-lg border border-line bg-canvas px-2 py-1"
                value={ready.api.accountId}
                onChange={(event) => {
                  setAccountId(event.target.value);
                }}
              >
                {ready.mailAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.personal ? account.name : `${account.name} (${t.shared})`}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span className="text-muted">{name || email}</span>
          )}
          {ready && ready.mailAccounts.length > 1 ? (
            <button
              type="button"
              className="rounded-lg px-3 py-1 hover:bg-hover"
              onClick={() => {
                setUnifiedOpen(true);
              }}
            >
              {t.allInboxes}
            </button>
          ) : null}
          {ready ? (
            <button
              type="button"
              className="rounded-lg px-3 py-1 hover:bg-hover"
              onClick={() => {
                setNotesOpen(true);
              }}
            >
              {t.notes}
            </button>
          ) : null}
          {ready?.contacts ? (
            <button
              type="button"
              className="rounded-lg px-3 py-1 hover:bg-hover"
              onClick={() => {
                setContactsOpen(true);
              }}
            >
              {t.contacts}
            </button>
          ) : null}
          {ready?.calendar ? (
            <button
              type="button"
              className="rounded-lg px-3 py-1 hover:bg-hover"
              onClick={() => {
                setTasksOpen(true);
              }}
            >
              {t.tasks}
            </button>
          ) : null}
          {ready?.calendar ? (
            <button
              type="button"
              className="rounded-lg px-3 py-1 hover:bg-hover"
              onClick={() => {
                setAgendaOpen(true);
              }}
            >
              {t.calendar}
            </button>
          ) : null}
          <button
            type="button"
            className="rounded-lg px-3 py-1 hover:bg-hover"
            onClick={() => {
              setRulesOpen(true);
            }}
          >
            {t.rules}
          </button>
          <button
            type="button"
            className="rounded-lg px-3 py-1 hover:bg-hover"
            onClick={() => {
              setVacationOpen(true);
            }}
          >
            {t.vacation}
          </button>
          <button
            type="button"
            className="rounded-lg px-3 py-1 hover:bg-hover"
            onClick={() => {
              setAppPasswordsOpen(true);
            }}
          >
            {t.appPasswords}
          </button>
          {ready && pushBrowser && notifications !== 'enabled' ? (
            <button
              type="button"
              className="rounded-lg px-3 py-1 hover:bg-hover"
              title={notifications === 'denied' ? t.notificationsDenied : undefined}
              onClick={() => {
                enableNotifications(ready.push, pushBrowser, 'nexus-web').then(setNotifications, () => {
                  setNotifications('unsupported');
                });
              }}
            >
              {t.enableNotifications}
            </button>
          ) : null}
          {settingsUrl ? (
            <a href={settingsUrl} className="rounded-lg px-3 py-1 hover:bg-hover">
              {t.mailboxSettings}
            </a>
          ) : null}
          <ThemeSwitcher t={t} />
          <form
            action="/auth/logout"
            method="post"
            onSubmit={(event) => {
              event.preventDefault();
              // Mail stored in the browser goes with the session, so the next person sees none of it.
              void Promise.all([
                fetch('/auth/logout', { method: 'POST', headers: { 'x-requested-with': 'nexus' } }).then(
                  (response) => response.json() as Promise<{ location: string }>,
                ),
                ready?.forget(),
              ]).then(([body]) => {
                window.location.assign(body.location);
              });
            }}
          >
            <button type="submit" className="rounded-lg px-3 py-1 text-accent hover:bg-hover">
              {t.signOut}
            </button>
          </form>
        </header>
        {activeEmail && ready ? (
          <ReaderPane
            t={t}
            email={activeEmail}
            api={ready.api}
            onArchive={() => void controller?.moveToRole('archive', [activeEmail.id])}
            onDelete={() => void controller?.moveToRole('trash', [activeEmail.id])}
            onSpam={() => void controller?.moveToRole('junk', [activeEmail.id])}
            onFlag={() => void controller?.toggleFlag([activeEmail.id])}
            onUnread={() => void controller?.setKeyword([activeEmail.id], '$seen', false)}
            onReply={(full, all) => {
              setCompose({ replyTo: full, all, own: [email] });
            }}
            onForward={(full) => {
              setCompose({ forward: full });
            }}
            {...(assistant ? { onAssistant: setAssistantFor } : {})}
          />
        ) : (
          <p className="grid flex-1 place-items-center text-muted">{t.noMessageSelected}</p>
        )}
      </main>
      {compose && composer && controller ? (
        <ComposePanel
          key={composeKey}
          t={t}
          seed={compose}
          composer={composer}
          identities={loadIdentities}
          upload={(file) => ready.api.upload(file, file.name)}
          {...(ready.contacts
            ? { suggest: (text: string) => suggestAddresses(ready.contacts as ContactsApi, text) }
            : {})}
          onClose={() => {
            setCompose(null);
          }}
          onSent={(undo) => {
            setToast({ text: t.sent, undo });
          }}
          onUndone={() => {
            setToast({ text: t.undone });
          }}
        />
      ) : null}
      {helpOpen ? (
        <ShortcutsHelp
          t={t}
          onClose={() => {
            setHelpOpen(false);
          }}
        />
      ) : null}
      {rulesOpen && ready ? (
        <RulesPanel
          t={t}
          api={ready.api}
          folders={state.mailboxes}
          onClose={() => {
            setRulesOpen(false);
          }}
        />
      ) : null}
      {contactsOpen && ready?.contacts ? (
        <ContactsPanel
          t={t}
          revision={revision}
          api={ready.contacts}
          onClose={() => {
            setContactsOpen(false);
          }}
        />
      ) : null}
      {unifiedOpen && ready ? (
        <UnifiedPanel
          t={t}
          load={ready.unified}
          onOpenAccount={(id) => {
            setUnifiedOpen(false);
            setAccountId(id);
          }}
          onClose={() => {
            setUnifiedOpen(false);
          }}
        />
      ) : null}
      {assistantFor && ready ? (
        <AssistantPanel
          t={t}
          conversation={assistantFor}
          onClose={() => {
            setAssistantFor(null);
          }}
          onDraft={(draft) => {
            const last = assistantFor[assistantFor.length - 1];
            setAssistantFor(null);
            setCompose(last ? { replyTo: last, own: [email], draft } : { draft });
          }}
          onEvent={(event) =>
            ready.calendar
              ? addProposedEvent(ready.calendar, event, Intl.DateTimeFormat().resolvedOptions().timeZone)
              : Promise.reject(new Error('no calendar'))
          }
        />
      ) : null}
      {notesOpen && ready ? (
        <NotesPanel
          t={t}
          api={ready.notes}
          onClose={() => {
            setNotesOpen(false);
          }}
        />
      ) : null}
      {tasksOpen && ready?.calendar ? (
        <TasksPanel
          t={t}
          revision={revision}
          api={ready.calendar}
          timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
          onClose={() => {
            setTasksOpen(false);
          }}
        />
      ) : null}
      {agendaOpen && ready?.calendar ? (
        <AgendaPanel
          t={t}
          revision={revision}
          api={ready.calendar}
          timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
          me={addresses}
          onClose={() => {
            setAgendaOpen(false);
          }}
        />
      ) : null}
      {appPasswordsOpen && ready ? (
        <AppPasswordsPanel
          t={t}
          api={ready.appPasswords}
          username={email}
          onClose={() => {
            setAppPasswordsOpen(false);
          }}
        />
      ) : null}
      {vacationOpen && ready ? (
        <VacationPanel
          t={t}
          api={ready.api}
          onClose={() => {
            setVacationOpen(false);
          }}
        />
      ) : null}
      {toast ? (
        <div
          role="status"
          className="nm-enter fixed bottom-6 left-6 flex items-center gap-4 rounded-xl bg-raised px-5 py-3 shadow-lg"
        >
          <span>{toast.text}</span>
          {toast.undo ? (
            <button type="button" className="font-semibold text-accent" onClick={toast.undo}>
              {t.undo}
            </button>
          ) : null}
          <button
            type="button"
            aria-label="×"
            onClick={() => {
              setToast(null);
            }}
          >
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
}
