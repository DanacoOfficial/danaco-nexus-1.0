// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/mail-app.tsx
// Responsibility:   Implements mail-app.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  effectiveShortcuts,
  eventLink,
  isEncrypted,
  keyToken,
  messageLink,
  messageText,
  noteFromMessage,
  ShortcutMatcher,
  type ShortcutAction,
  snoozeChoices,
} from '@nexus-mail/domain';
import {
  DEFAULT_SETTINGS,
  type Email,
  type Identity,
  JmapNetworkError,
  type NoteLink,
} from '@nexus-mail/jmap-client';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  type ComposeFields as ClientComposeFields,
  createClientTranslator,
  LocalBlobs,
  sessionProtector,
} from '@nexus-mail/client-core';
import { PassphraseDialog } from './passphrase-dialog';
import { cryptoServiceFor, lockAll, personalAccountId } from '../client/crypto';
import { desktopNotifier } from '../client/desktop-notifications';
import { type ComposeFields, Composer } from '../client/composer';
import { AccountSessions } from '../client/account-sessions';
import { bffExternalAccounts } from '../client/external-accounts';
import { outboxDelivery, type Ready, suggestAddresses } from '../client/connection';
import { INITIAL_STATE, mailboxByRole } from '../client/mail-state';
import { sendCounterProposal } from '../client/invitations';
import { browserPush, enableNotifications, type NotificationsResult } from '../client/notifications';
import type { QueuedMessage } from '../client/queued-message';
import { clearServiceWorkerCache, registerServiceWorker } from '../client/service-worker';
import { recallIdentities, rememberIdentities } from '../client/identity-cache';
import { forgetSession } from '../client/last-session';
import type { SettingsState } from '../client/settings-controller';
import { type Locale, messages } from '../i18n/messages';
import { DEFAULT_ROUTE, type ModuleId, type Route } from '../client/route';
import { useNarrow } from '../client/use-narrow';
import { useRoute } from '../client/use-route';
import {
  addProposedEvent,
  calendarMaterial,
  createEventFromMessage,
  createTaskFromMessage,
  mailboxMaterial,
  plannerCalendar,
  ReminderScheduler,
  rescheduleEvent,
  saveTask,
  toAssistantMail,
  unreadMaterial,
} from '@nexus-mail/client-core';
import { type AssistantHost, AssistantPanel } from './assistant-panel';
import { BulkBar } from './bulk-bar';
import { ComposePanel, type ComposeSeed } from './compose-panel';
import { CalendarPage } from './calendar/calendar-page';
import { ContactsPage } from './contacts/contacts-page';
import { FolderManager } from './folder-manager';
import { MailList } from './mail-list';
import { NotesPage } from './notes/notes-page';
import { ReaderPane, type ReaderActions } from './reader-pane';
import { SearchHelp } from './search-help';
import { SettingsPage } from './settings/settings-page';
import { ShortcutsHelp } from './shortcuts-help';
import { Sidebar } from './sidebar';
import { StatusNotices } from './status-notices';
import { TasksPage } from './tasks/tasks-page';
import { UnifiedHost } from './unified-host';

export { addProposedEvent, deleteReplica, keepSubscribed, suggestAddresses } from '../client/connection';

export interface MailAppProps {
  email: string;
  name: string;
  locale: Locale;
  /** The deployment has an assistant service (ADR-0024). */
  assistant?: boolean;
  /** Mailbox settings (addresses, aliases, domains) on the same host. */
  settingsUrl?: string;
  /** Host that programs outside Nexus connect to (IMAP, SMTP, CalDAV, CardDAV). */
  connectHost?: string;
  /** The mark of the active brand direction; without it the header shows the name of the product. */
  logo?: ReactNode;
  /** The signet alone, shown instead of `logo` on a narrow screen (the book of the mark: 32 px). */
  compactLogo?: ReactNode;
}

const noop = () => () => undefined;
const NO_PREFERENCES: SettingsState = { settings: DEFAULT_SETTINGS, loaded: false, error: false };
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function MailApp({
  email,
  name,
  locale: serverLocale,
  assistant = false,
  settingsUrl,
  connectHost: configuredHost,
  logo,
  compactLogo,
}: MailAppProps) {
  const connectHost = configuredHost ?? `mail.${email.slice(email.lastIndexOf('@') + 1)}`;
  const [ready, setReady] = useState<Ready | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [compose, setCompose] = useState<ComposeSeed | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [folderDialog, setFolderDialog] = useState<'manage' | 'create' | null>(null);
  const [assistantFor, setAssistantFor] = useState<Email[] | null>(null);
  const [accountId, setAccountId] = useState<string | undefined>(undefined);
  const [unifiedOpen, setUnifiedOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [selectMode, setSelectMode] = useState(false);
  const [announce, setAnnounce] = useState('');
  const [notifications, setNotifications] = useState<NotificationsResult | 'off'>('off');
  const [route, navigate] = useRoute();
  const sessions = useMemo(() => new AccountSessions(), []);
  const external = useMemo(() => bffExternalAccounts(), []);
  const narrow = useNarrow();
  const pushBrowser = useMemo(() => browserPush(), []);
  const composeWindow = useRef('');

  const controller = ready?.controller;
  const state = useSyncExternalStore(
    controller?.subscribe ?? noop,
    controller?.snapshot ?? (() => INITIAL_STATE),
    () => INITIAL_STATE,
  );
  const preferences = useSyncExternalStore(
    ready?.settings.subscribe ?? noop,
    ready?.settings.snapshot ?? (() => NO_PREFERENCES),
    () => NO_PREFERENCES,
  );
  const settings = preferences.settings;
  const locale: Locale = settings.language !== 'auto' ? settings.language : serverLocale;
  const t = messages(locale);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const dateLocale = locale === 'en' ? 'en-US' : 'pl-PL';
  const zone = settings.timeZone || timeZone();
  const collab = ready?.collaboration ?? null;
  const quickCalendar = collab?.planner ? plannerCalendar(collab.planner) : null;
  const now = useMemo(() => new Date(), [state.ids]);

  useEffect(() => {
    void registerServiceWorker();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const notify = desktopNotifier(window as never);
    sessions
      .open(
        accountId,
        () => {
          setRevision((current) => current + 1);
        },
        () => {
          setAnnounce(t.newMailNotification);
          if (notify && document.hidden) notify('Nexus Mail', t.newMailNotification);
        },
      )
      .then((connection) => {
        if (!cancelled) setReady(connection);
      })
      .catch((error: unknown) => {
        if ((error as { status?: number }).status === 401) window.location.assign('/auth/login');
        else setFailure('connect');
      });
    return () => {
      cancelled = true;
    };
  }, [sessions, accountId, t.newMailNotification]);

  useEffect(
    () => () => {
      void sessions.stopAll();
    },
    [sessions],
  );

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('external');
    if (!result) return;
    window.history.replaceState(null, '', window.location.pathname);
    setToast({
      text: { added: t.externalAdded, cancelled: t.externalCancelled }[result] ?? t.externalFailed,
    });
    if (result === 'added') setUnifiedOpen(true);
  }, [t.externalAdded, t.externalCancelled, t.externalFailed]);

  useEffect(() => {
    if (!ready || !pushBrowser || Notification.permission !== 'granted') return;
    enableNotifications(ready.push, pushBrowser, 'nexus-web').then(setNotifications, () => {
      setNotifications('unsupported');
    });
  }, [ready, pushBrowser]);

  // A shared mailbox is written from the personal account (`personalSender`); its own Drafts and Sent are not used.
  const sender = ready?.sender ?? null;
  const sendApi = sender?.api ?? ready?.api;
  const draftsId = sender ? sender.folders.drafts : controller?.mailbox('drafts')?.id;
  const sentId = sender ? sender.folders.sent : controller?.mailbox('sent')?.id;
  const undoSeconds = settings.undoSeconds;
  // One outbox key per compose window, unique across reloads; a draft reopened from the outbox keeps its own.
  const composeKey = useMemo(
    () => (composeWindow.current = compose ? (compose.queueKey ?? `compose-${crypto.randomUUID()}`) : ''),
    [compose],
  );
  const composer = useMemo(
    () =>
      sendApi && draftsId && sentId
        ? new Composer(
            sendApi,
            { drafts: draftsId, sent: sentId },
            {
              undoSeconds,
              ...(compose?.edit && !sender ? { draftId: compose.edit.id } : {}),
            },
          )
        : null,
    // A composer belongs to one compose window; a changed setting applies to the next one.
    [sendApi, sender, draftsId, sentId, composeKey],
  );

  const loadIdentities = useCallback(async (): Promise<Identity[]> => {
    if (!controller) return [];
    let list: Identity[];
    try {
      list = sender ? (await sender.api.identities()).list : await controller.identities();
      rememberIdentities(list, localStorage);
    } catch (error) {
      list = recallIdentities(localStorage);
      if (!(error instanceof JmapNetworkError) || list.length === 0) throw error;
    }
    const shown = sender ? ready.mailAccounts.find((account) => account.id === ready.api.accountId)?.name : undefined;
    const own = shown ? list.find((identity) => identity.email.toLowerCase() === shown.toLowerCase())?.id : undefined;
    const wanted = own ?? settings.defaultIdentityId;
    const sorted = [...list].sort((a, b) => Number(b.id === wanted) - Number(a.id === wanted));
    identityList.current = sorted;
    return sorted;
  }, [controller, sender, ready, settings.defaultIdentityId]);

  // End-to-end encryption (ADR-0096): the keys of this browser and the step that protects a message before it is stored.
  const identityList = useRef<Identity[]>([]);
  const cryptoTranslator = useMemo(
    () =>
      createClientTranslator(
        dateLocale.toLowerCase().startsWith('en') ? 'en' : 'pl',
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      ),
    [dateLocale],
  );
  const encryption = useMemo(() => {
    if (!ready) return null;
    const service = cryptoServiceFor(personalAccountId(ready));
    // Files of a message to be encrypted stay in this tab and go to the server only inside the encrypted message.
    const local = new LocalBlobs();
    const protect = sessionProtector({
      service,
      identities: () => identityList.current,
      loadBlob: local.loader(async (blobId) => {
        const response = await ready.client.download(
          ready.api.accountId,
          blobId,
          'attachment',
          'application/octet-stream',
        );
        return new Uint8Array(await response.arrayBuffer());
      }),
    });
    return {
      service,
      local,
      protect: (fields: ComposeFields, mode: 'draft' | 'send') =>
        protect({ ...fields, attachments: fields.attachments ?? [] } as unknown as ClientComposeFields, mode),
      autocrypt: (identityId: string) => {
        const email = identityList.current.find((entry) => entry.id === identityId)?.email;
        return email ? service.autocryptForPlain(email) : Promise.resolve(null);
      },
    };
  }, [ready]);

  const assistantHost = useMemo<AssistantHost | null>(() => {
    if (!ready) return null;
    const calendar = ready.calendar;
    const inbox = mailboxByRole(state.mailboxes, 'inbox')?.id;
    const noCalendar = () => Promise.reject(new Error('no calendar'));
    return {
      searchMailbox: (question) => mailboxMaterial(ready.api, question),
      unread: () => (inbox ? unreadMaterial(ready.api, inbox) : Promise.resolve([])),
      calendar: calendar ? () => calendarMaterial(calendar, new Date()) : null,
      categories: settings.categories.map((category) => ({ id: category.id, name: category.name })),
      timeZone: timeZone(),
      now: () => new Date(),
      addEvent: (event) => (calendar ? addProposedEvent(calendar, event, timeZone()) : noCalendar()),
      addTask: (task) => (calendar ? saveTask(calendar, task, timeZone()) : noCalendar()),
      reschedule: (move) => (calendar ? rescheduleEvent(calendar, move) : noCalendar()),
      categorize: (emailId, categoryId) => ready.controller.toggleCategory(categoryId, [emailId]),
    };
  }, [ready, state.mailboxes, settings.categories]);

  const flushOutbox = useCallback(async () => {
    if (!ready || !sendApi || !draftsId || !sentId) return;
    const result = await ready.outbox.flush(
      outboxDelivery(sendApi, () => ({ drafts: draftsId, sent: sentId })),
    );
    ready.controller.setOutbox((await ready.outbox.list()).length);
    if (result.delivered.length > 0) {
      setToast({ text: t.outboxDelivered.replace('{count}', String(result.delivered.length)) });
      await ready.controller.refresh();
    }
  }, [ready, sendApi, draftsId, sentId, t.outboxDelivered]);

  useEffect(() => {
    if (!controller) return undefined;
    const on = () => {
      void controller.setOnline(true).then(flushOutbox);
    };
    const off = () => {
      void controller.setOnline(false);
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    if (state.online) void flushOutbox();
    const timer = setInterval(() => {
      if (!document.hidden && navigator.onLine) void controller.wakeSnoozed();
    }, 60_000);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      clearInterval(timer);
    };
    // The outbox is also sent when the first state loads; later flushes follow the browser events.
  }, [controller, flushOutbox]);

  const [addresses, setAddresses] = useState<readonly string[]>([email]);
  useEffect(() => {
    if (route.module !== 'calendar') return;
    loadIdentities().then(
      (identities) => {
        setAddresses([email, ...identities.map((identity) => identity.email)]);
      },
      () => undefined,
    );
  }, [route.module, email, loadIdentities]);

  useEffect(() => {
    if (!collab) return;
    void collab.planner?.start(settings.calendarFeeds);
    void collab.people?.start();
    void collab.notes.start();
    // The copies are started once per connection; the feeds follow the settings in their own effect.
  }, [collab]);

  useEffect(() => {
    if (!collab) return;
    void collab.planner?.sync();
    void collab.people?.sync();
    if (route.module === 'notes') void collab.notes.sync();
  }, [collab, revision, route.module]);

  useEffect(() => {
    void collab?.planner?.refreshFeeds(settings.calendarFeeds);
  }, [collab, settings.calendarFeeds]);

  useEffect(() => {
    if (!collab) return;
    void collab.planner?.setOnline(state.online);
    void collab.people?.setOnline(state.online);
    void collab.notes.setOnline(state.online);
  }, [collab, state.online]);

  useEffect(() => {
    const planner = collab?.planner;
    if (!planner) return undefined;
    const scheduler = new ReminderScheduler({
      events: () => planner.snapshot().objects,
      ready: () => planner.snapshot().loaded,
      zone: () => zone,
      storage: localStorage,
      notify: (reminder) => {
        const when = reminder.subjectAt.toLocaleTimeString(dateLocale, {
          hour: '2-digit',
          minute: '2-digit',
        });
        setToast({ text: `${reminder.title} · ${when}` });
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted')
          new Notification(reminder.title, {
            body: reminder.location ? `${when} · ${reminder.location}` : when,
          });
      },
    });
    return scheduler.start();
  }, [collab, zone, dateLocale]);

  const activeEmail = state.active ? state.emails[state.active] : undefined;
  const summaries = useMemo(
    () => state.ids.map((id) => state.emails[id]).filter((entry): entry is Email => entry !== undefined),
    [state.ids, state.emails],
  );
  const bindings = useMemo(() => effectiveShortcuts(settings.shortcuts), [settings.shortcuts]);
  const matcher = useMemo(() => new ShortcutMatcher(bindings), [bindings]);
  const readingPane = settings.readingPane;
  const separatePane = narrow || readingPane === 'off';

  const go = useCallback(
    (module: ModuleId, pane: Route['pane'] = 'list') => {
      navigate({ ...DEFAULT_ROUTE, module, pane, section: route.section });
    },
    [navigate, route.section],
  );

  async function fullEmail(id: string): Promise<Email | null> {
    return (await ready?.reader.email(id))?.value ?? null;
  }

  async function openMessage(id: string) {
    if (!controller) return;
    const message = state.emails[id];
    if (message?.keywords['$draft']) {
      const full = await fullEmail(id);
      if (full) setCompose({ edit: full });
      return;
    }
    await controller.open(id);
    if (separatePane) go('mail', 'reader');
  }

  const run = useCallback(
    (action: ShortcutAction) => {
      if (!controller) return;
      const role = (name: 'inbox' | 'drafts' | 'sent' | 'archive' | 'trash') => {
        const target = mailboxByRole(state.mailboxes, name);
        if (target) {
          void controller.openMailbox(target.id);
          go('mail', 'list');
        }
      };
      const reply = (all: boolean) => {
        if (state.active)
          void fullEmail(state.active).then((full) => {
            if (full) setCompose({ replyTo: full, all, own: [email] });
          });
      };
      switch (action) {
        case 'compose':
          setCompose({});
          break;
        case 'search':
          document.getElementById('nm-search')?.focus();
          break;
        case 'next':
          void controller.step(1);
          break;
        case 'previous':
          void controller.step(-1);
          break;
        case 'open':
          if (state.active) void openMessage(state.active);
          break;
        case 'archive':
          void controller.moveToRole('archive');
          break;
        case 'delete':
          void controller.moveToRole('trash');
          break;
        case 'spam':
          void controller.moveToRole('junk');
          break;
        case 'flag':
          void controller.toggleFlag();
          break;
        case 'pin':
          void controller.togglePin();
          break;
        case 'snooze': {
          const choice = snoozeChoices(new Date())[0];
          if (choice) void controller.snooze(choice.at);
          break;
        }
        case 'reply':
          reply(false);
          break;
        case 'replyAll':
          reply(true);
          break;
        case 'forward':
          if (state.active)
            void fullEmail(state.active).then((full) => {
              if (full) setCompose({ forward: full });
            });
          break;
        case 'markRead':
          void controller.setKeyword(undefined, '$seen', true);
          break;
        case 'markUnread':
          void controller.setKeyword(undefined, '$seen', false);
          break;
        case 'selectAll':
          controller.selectAll();
          break;
        case 'toggleSelect':
          if (state.active) {
            const next = new Set(state.selected);
            if (next.has(state.active)) next.delete(state.active);
            else next.add(state.active);
            controller.select(next);
          }
          break;
        case 'goInbox':
          role('inbox');
          break;
        case 'goDrafts':
          role('drafts');
          break;
        case 'goSent':
          role('sent');
          break;
        case 'goArchive':
          role('archive');
          break;
        case 'goTrash':
          role('trash');
          break;
        case 'goMail':
          go('mail');
          break;
        case 'goCalendar':
          go('calendar');
          break;
        case 'goTasks':
          go('tasks');
          break;
        case 'goContacts':
          go('contacts');
          break;
        case 'goNotes':
          go('notes');
          break;
        case 'goSettings':
          go('settings');
          break;
        case 'help':
          setHelpOpen(true);
          break;
      }
    },
    // The handlers read the latest state on each key press through this callback.
    [controller, state, email, go, separatePane],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest('input, textarea, select, [role="dialog"], [role="menu"], [role="textbox"]'))
      )
        return;
      const token = keyToken(event);
      if (token === null) return;
      if (token === 'delete') {
        event.preventDefault();
        run('delete');
        return;
      }
      const result = matcher.feed(token, Date.now());
      if (result.action) {
        event.preventDefault();
        run(result.action);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [matcher, run]);

  if (failure) {
    return (
      <main className="grid h-full place-items-center p-8 text-center">
        <p role="alert">{t.connectFailed}</p>
      </main>
    );
  }

  const categories = settings.categories;
  const calendarOn = Boolean(ready?.calendar);
  const available: ModuleId[] = [
    'mail',
    ...(calendarOn ? (['calendar', 'tasks'] as const) : []),
    ...(ready?.contacts ? (['contacts'] as const) : []),
    'notes',
    'settings',
  ];

  const readerActions: ReaderActions | null =
    activeEmail && controller
      ? {
          archive: () => void controller.moveToRole('archive', [activeEmail.id]),
          remove: () => void controller.moveToRole('trash', [activeEmail.id]),
          spam: () => void controller.moveToRole('junk', [activeEmail.id]),
          toggleFlag: () => void controller.toggleFlag([activeEmail.id]),
          setFollowUp: (date) => void controller.setFollowUp(date, [activeEmail.id]),
          togglePin: () => void controller.togglePin([activeEmail.id]),
          markUnread: () => void controller.setKeyword([activeEmail.id], '$seen', false),
          toggleCategory: (id) => void controller.toggleCategory(id, [activeEmail.id]),
          snooze: (at) => {
            void controller.snooze(at, [activeEmail.id]).then(() => {
              setToast({ text: `${t.snoozedUntil} ${at.toLocaleString(dateLocale)}` });
            });
            if (separatePane) go('mail', 'list');
          },
          reportPhishing: () => {
            const address = settings.phishingReportAddress;
            void fullEmail(activeEmail.id).then((full) => {
              if (full && address)
                setCompose({ report: { message: full, to: address, subject: t.phishingReportSubject } });
            });
            void controller.reportPhishing([activeEmail.id]);
          },
          reply: (full, all) => {
            setCompose({ replyTo: full, all, own: [email] });
          },
          forward: (full) => {
            setCompose({ forward: full });
          },
          ...(assistant ? { assistant: setAssistantFor } : {}),
          ...(quickCalendar
            ? {
                createTask: () => {
                  void createTaskFromMessage(quickCalendar, activeEmail.subject ?? t.noSubject, zone).then(
                    () => {
                      setToast({ text: t.taskCreated });
                    },
                    () => {
                      setToast({ text: t.saveFailed });
                    },
                  );
                },
                createEvent: () => {
                  void createEventFromMessage(
                    quickCalendar,
                    activeEmail.subject ?? t.noSubject,
                    new Date(),
                    zone,
                  ).then(
                    () => {
                      setToast({ text: t.eventCreated });
                    },
                    () => {
                      setToast({ text: t.saveFailed });
                    },
                  );
                },
              }
            : {}),
          ...(collab
            ? {
                createNote: () => {
                  void fullEmail(activeEmail.id).then(async (full) => {
                    if (!full) return;
                    const made = noteFromMessage(full, messageText(full));
                    try {
                      await collab.notes.create(
                        { title: made.title, html: made.html, tags: [] },
                        null,
                        made.links,
                      );
                      setToast({ text: t.noteCreated });
                    } catch {
                      setToast({ text: t.saveFailed });
                    }
                  });
                },
              }
            : {}),
          sendReceipt: async (message) => {
            const identities = await loadIdentities();
            const mine = new Set(
              [...(message.to ?? []), ...(message.cc ?? [])].map((address) => address.email.toLowerCase()),
            );
            const identity = identities.find((entry) => mine.has(entry.email.toLowerCase())) ?? identities[0];
            if (!identity) throw new Error('no identity');
            await ready.api.sendReadReceipt(message.id, identity.id, t.receiptSubject, t.receiptText);
            await controller.setKeyword([message.id], '$mdnsent', true);
          },
        }
      : null;

  const noteTargets = {
    message: activeEmail ? messageLink(activeEmail) : null,
    events: (collab?.planner?.snapshot().objects ?? [])
      .filter((object) => object['@type'] !== 'Task')
      .sort((a, b) => (b.start ?? '').localeCompare(a.start ?? ''))
      .flatMap((object) => eventLink(object) ?? [])
      .slice(0, 50),
  };

  function openNoteLink(link: NoteLink) {
    if (link.type === 'message') {
      go('mail');
      void controller?.search(link.title);
      return;
    }
    const event = collab?.planner?.snapshot().objects.find((object) => object.uid === link.ref);
    navigate({ ...DEFAULT_ROUTE, module: 'calendar', date: event?.start?.slice(0, 10) ?? null });
  }

  const settingsContext =
    ready && controller
      ? {
          t,
          locale: dateLocale,
          email,
          settings,
          settingsError: preferences.error,
          updateSettings: (change: Parameters<typeof ready.settings.update>[0]) =>
            ready.settings.update(change),
          mail: ready.api,
          sharing: ready.sharing,
          templates: ready.templates,
          appPasswords: ready.appPasswords,
          mailboxes: state.mailboxes,
          folderActions: {
            create: (folderName: string, parentId: string | null) =>
              controller.createFolder(folderName, parentId),
            rename: (id: string, folderName: string) => controller.renameFolder(id, folderName),
            move: (id: string, parentId: string | null) => controller.moveFolder(id, parentId),
            subscribe: (id: string, subscribed: boolean) => controller.setSubscribed(id, subscribed),
            remove: (id: string, withMessages: boolean) => controller.deleteFolder(id, withMessages),
          },
          identities: loadIdentities,
          notifications: {
            supported: pushBrowser !== null,
            state: notifications,
            enable: () => {
              if (pushBrowser)
                enableNotifications(ready.push, pushBrowser, 'nexus-web').then(setNotifications, () => {
                  setNotifications('unsupported');
                });
            },
          },
          outbox: {
            list: () => ready.outbox.list(),
            retry: async (id: string) => {
              await ready.outbox.retry(id);
              await flushOutbox();
            },
            remove: async (id: string) => {
              await ready.outbox.remove(id);
              controller.setOutbox((await ready.outbox.list()).length);
            },
          },
          clearLocalCopy: () => sessions.forgetAll(),
          external,
          online: state.online,
          connectHost,
          keyAccountId: personalAccountId(ready),
          zone,
          calendars: collab?.planner?.snapshot().calendars ?? [],
          ...(settingsUrl ? { accountSettingsUrl: settingsUrl } : {}),
          onClose: () => {
            go('mail');
          },
        }
      : null;

  const showSidebar = !narrow || (route.module === 'mail' && route.pane === 'folders');
  const showList =
    route.module === 'mail' &&
    (!narrow || route.pane === 'list') &&
    !(readingPane === 'off' && route.pane === 'reader');
  const showReader =
    route.module === 'mail' &&
    (narrow ? route.pane === 'reader' : readingPane === 'off' ? route.pane === 'reader' : true);
  const listColumns = readingPane === 'bottom' && !narrow ? 'flex-col' : 'flex-row';

  const bulk = controller ? (
    <BulkBar
      t={t}
      selected={state.selected.size}
      loaded={state.ids.length}
      total={state.total}
      selectMode={selectMode}
      onSelectMode={setSelectMode}
      mailboxes={state.mailboxes}
      categories={categories}
      now={new Date()}
      locale={dateLocale}
      actions={{
        selectAll: () => {
          controller.selectAll();
        },
        selectAllInFolder: () => void controller.selectAllInFolder(),
        clear: () => {
          controller.clearSelection();
        },
        archive: () => void controller.moveToRole('archive'),
        remove: () => void controller.moveToRole('trash'),
        spam: () => void controller.moveToRole('junk'),
        moveTo: (id) => void controller.move(id),
        markRead: (read) => void controller.setKeyword(undefined, '$seen', read),
        flag: () => void controller.toggleFlag(),
        pin: () => void controller.togglePin(),
        toggleCategory: (id) => void controller.toggleCategory(id),
        snooze: (at) => void controller.snooze(at),
      }}
    />
  ) : null;

  const listPane = (
    <section
      className={`flex min-h-0 flex-col border-line bg-surface ${readingPane === 'bottom' && !narrow ? 'h-2/5 border-b' : 'border-x'} ${separatePane ? 'flex-1' : readingPane === 'bottom' ? '' : 'w-[min(420px,40%)] shrink-0'}`}
      aria-label={t.list}
    >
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
          key={state.query}
          defaultValue={state.query}
          placeholder={t.search}
          className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-ink"
        />
      </form>
      <SearchHelp
        t={t}
        onPick={(example) => {
          const input = document.getElementById('nm-search');
          if (input instanceof HTMLInputElement) {
            input.value = `${input.value} ${example}`.trim();
            input.focus();
          }
        }}
      />
      <StatusNotices
        t={t}
        online={state.online}
        fromReplica={state.fromReplica}
        outbox={state.outbox}
        rejections={state.rejections}
        rejected={state.rejected}
        onDismiss={() => {
          controller?.dismissRejected();
        }}
        onOutbox={() => {
          navigate({ ...DEFAULT_ROUTE, module: 'settings', section: 'offline' });
        }}
      />
      {state.error ? (
        <p role="alert" className="px-3 py-2 text-danger">
          {t.loadFailed}
        </p>
      ) : null}
      {bulk}
      <div className="min-h-0 flex-1">
        <MailList
          messages={summaries}
          selected={state.selected}
          active={state.active}
          now={now}
          locale={dateLocale}
          categories={categories}
          density={settings.density}
          selectMode={selectMode}
          labels={{
            list: t.list,
            noSubject: t.noSubject,
            unread: t.unread,
            flagged: t.flagged,
            pinned: t.pinned,
            attachment: t.attachment,
            empty: state.loading ? t.loading : t.empty,
            due: t.followDue,
            overdue: t.followOverdue,
          }}
          onOpen={(id) => void openMessage(id)}
          onSelectionChange={(selection) => {
            controller?.select(selection);
          }}
          onEndReached={() => void controller?.loadMore()}
          onDragStart={(ids, event) => {
            event.dataTransfer.setData('application/x-nexus-emails', JSON.stringify(ids));
            event.dataTransfer.effectAllowed = 'move';
          }}
        />
      </div>
    </section>
  );

  const module =
    ready && controller ? (
      route.module === 'mail' ? (
        <div className={`flex min-h-0 flex-1 ${listColumns}`}>
          {showList ? listPane : null}
          {showReader ? (
            <div className="flex min-h-0 min-w-0 flex-1 flex-col" aria-live="off">
              {activeEmail && readerActions ? (
                <ReaderPane
                  t={t}
                  email={activeEmail}
                  reader={ready.reader}
                  accountId={ready.api.accountId}
                  categories={categories}
                  locale={dateLocale}
                  now={now}
                  online={state.online}
                  receiptPolicy={settings.receiptPolicy}
                  actions={readerActions}
                  {...(encryption
                    ? {
                        protection: {
                          service: encryption.service,
                          mail: ready.api,
                          index: ready.protectedIndex,
                          translator: cryptoTranslator,
                        },
                      }
                    : {})}
                  {...(collab?.planner && draftsId && sentId
                    ? {
                        invitations: {
                          zone,
                          addresses,
                          planner: collab.planner,
                          online: state.online,
                          onPropose: async (invitation, proposal, comment) => {
                            const identities = await loadIdentities();
                            const own = invitation.me?.address.replace(/^mailto:/i, '').toLowerCase();
                            const identity =
                              identities.find((entry) => entry.email.toLowerCase() === own) ?? identities[0];
                            if (!identity) throw new Error('no identity');
                            const title = invitation.event.title;
                            const time = `${proposal.start.slice(0, 10)} ${proposal.start.slice(11, 16)} (${proposal.timeZone})`;
                            await sendCounterProposal(
                              { api: sendApi ?? ready.api, folders: { drafts: draftsId, sent: sentId }, identity },
                              invitation,
                              proposal,
                              {
                                subject: t.rsvpProposeSubject.replace('{title}', title),
                                body: t.rsvpProposeBody.replace('{title}', title).replace('{time}', time),
                              },
                              comment,
                            );
                          },
                          onOpenEvent: (event) => {
                            navigate({
                              ...DEFAULT_ROUTE,
                              module: 'calendar',
                              date: event.start?.slice(0, 10) ?? null,
                            });
                          },
                        },
                      }
                    : {})}
                  {...(separatePane
                    ? {
                        onBack: () => {
                          go('mail', 'list');
                        },
                      }
                    : {})}
                />
              ) : (
                <p className="grid flex-1 place-items-center text-muted">{t.noMessageSelected}</p>
              )}
            </div>
          ) : null}
        </div>
      ) : route.module === 'calendar' && collab?.planner ? (
        <CalendarPage
          t={t}
          locale={dateLocale}
          controller={collab.planner}
          people={collab.people}
          principals={collab.principals}
          route={route}
          navigate={navigate}
          settings={settings}
          updateFeeds={(feeds) => ready.settings.update({ calendarFeeds: feeds })}
          me={{ address: email, name }}
          addresses={addresses}
          zone={zone}
          onToast={(text) => {
            setToast({ text });
          }}
          onOpenBooking={() => {
            navigate({ ...DEFAULT_ROUTE, module: 'settings', section: 'booking' });
          }}
        />
      ) : route.module === 'tasks' && collab?.planner ? (
        <TasksPage
          t={t}
          locale={dateLocale}
          zone={zone}
          controller={collab.planner}
          route={route}
          navigate={navigate}
          taskLists={settings.taskLists}
          defaultReminder={settings.defaultReminderMinutes}
          setTaskLists={(ids) => ready.settings.update({ taskLists: ids })}
          onToast={(text) => {
            setToast({ text });
          }}
        />
      ) : route.module === 'contacts' && collab?.people ? (
        <ContactsPage
          t={t}
          controller={collab.people}
          route={route}
          navigate={navigate}
          narrow={narrow}
          onCompose={(address) => {
            setCompose({ draft: { to: [address], subject: '', text: '' } });
          }}
          onToast={(text) => {
            setToast({ text });
          }}
        />
      ) : route.module === 'notes' && collab ? (
        <NotesPage
          t={t}
          locale={dateLocale}
          controller={collab.notes}
          route={route}
          navigate={navigate}
          narrow={narrow}
          targets={noteTargets}
          onOpenLink={openNoteLink}
          onToast={(text) => {
            setToast({ text });
          }}
        />
      ) : route.module === 'settings' && settingsContext ? (
        <SettingsPage
          context={settingsContext}
          section={route.section}
          onSection={(section) => {
            navigate({ ...DEFAULT_ROUTE, module: 'settings', section });
          }}
        />
      ) : (
        <p className="grid flex-1 place-items-center text-muted">{t.moduleUnavailable}</p>
      )
    ) : (
      <p role="status" className="grid flex-1 place-items-center text-muted">
        {t.loading}
      </p>
    );

  return (
    <div className="flex h-full flex-col bg-canvas">
      <a href="#nm-message-list" className="nm-sr-only focus:not-sr-only focus:p-2">
        {t.skipToList}
      </a>
      <header className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-2">
        {narrow && !(route.module === 'mail' && route.pane === 'folders') ? (
          <button
            type="button"
            className="rounded-lg px-3 py-1 hover:bg-hover"
            onClick={() => {
              go('mail', 'folders');
            }}
          >
            {t.menu}
          </button>
        ) : null}
        {(narrow ? (compactLogo ?? logo) : logo) ?? <span className="font-semibold">{t.appName}</span>}
        <span className="flex-1" />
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
        {ready ? (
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
        {ready && assistant ? (
          <button
            type="button"
            className="rounded-lg px-3 py-1 hover:bg-hover"
            onClick={() => {
              setAssistantFor([]);
            }}
          >
            {t.assistant}
          </button>
        ) : null}
        <form
          action="/auth/logout"
          method="post"
          onSubmit={(event) => {
            event.preventDefault();
            void Promise.all([
              fetch('/auth/logout', { method: 'POST', headers: { 'x-requested-with': 'nexus' } }).then(
                (response) => response.json() as Promise<{ location: string }>,
              ),
              sessions.forgetAll(),
              clearServiceWorkerCache(),
            ]).then(([body]) => {
              lockAll();
              forgetSession(localStorage);
              window.location.assign(body.location);
            });
          }}
        >
          <button type="submit" className="rounded-lg px-3 py-1 text-accent hover:bg-hover">
            {t.signOut}
          </button>
        </form>
      </header>
      <div className={`grid min-h-0 flex-1 ${narrow ? 'grid-cols-1' : 'grid-cols-[260px_1fr]'}`}>
        {showSidebar ? (
          <Sidebar
            t={t}
            module={route.module}
            available={available}
            onModule={(id) => {
              go(id);
            }}
            mailboxes={state.mailboxes}
            current={state.mailboxId}
            categories={categories}
            activeQuery={state.query}
            onOpen={(id) => {
              void controller?.openMailbox(id);
              go('mail', 'list');
            }}
            onCompose={() => {
              setCompose({});
            }}
            onDrop={(ids, target) => void controller?.move(target, ids)}
            onCategory={(categoryName) => {
              void controller?.search(`label:"${categoryName}"`);
              go('mail', 'list');
            }}
            onManageFolders={() => {
              setFolderDialog('manage');
            }}
            onNewFolder={() => {
              setFolderDialog('create');
            }}
            onDropToModule={(target, ids) => {
              const calendar = quickCalendar;
              if (!calendar) return;
              for (const id of ids) {
                const subject = state.emails[id]?.subject ?? t.noSubject;
                void (
                  target === 'tasks'
                    ? createTaskFromMessage(calendar, subject, zone)
                    : createEventFromMessage(calendar, subject, new Date(), zone)
                ).then(
                  () => {
                    setToast({ text: target === 'tasks' ? t.taskCreated : t.eventCreated });
                  },
                  () => {
                    setToast({ text: t.saveFailed });
                  },
                );
              }
            }}
            onDropCategory={(categoryId, ids) => {
              void controller?.setKeyword(ids, `$label-${categoryId}`, true);
            }}
          />
        ) : null}
        <main id="nm-main" className="flex min-h-0 min-w-0 flex-col" aria-label={t.content}>
          {module}
        </main>
      </div>
      <div aria-live="polite" className="nm-sr-only">
        {announce}
      </div>
      {compose && composer && controller ? (
        <ComposePanel
          key={composeKey}
          t={t}
          locale={dateLocale}
          seed={compose}
          composer={composer}
          {...(encryption ? { crypto: encryption } : {})}
          identities={loadIdentities}
          templates={() => ready.templates.list()}
          uploads={ready.uploads}
          uploadBlob={(blob, fileName) => (sendApi ?? ready.api).upload(blob, fileName)}
          blobUrl={(blobId, fileName, type) =>
            `/bff/jmap/download/${encodeURIComponent((sendApi ?? ready.api).accountId)}/${encodeURIComponent(blobId)}/${encodeURIComponent(fileName)}?accept=${encodeURIComponent(type)}`
          }
          online={state.online}
          assistant={assistant}
          assistantContext={
            compose.replyTo && !isEncrypted(compose.replyTo) ? [toAssistantMail(compose.replyTo)] : []
          }
          queue={async (message: QueuedMessage) => {
            await ready.outbox.put(composeKey, message.kind, message);
            controller.setOutbox((await ready.outbox.list()).length);
          }}
          {...(collab?.people
            ? {
                suggest: async (text: string) =>
                  (await collab.people?.suggest(text, 10))?.map((entry) =>
                    entry.name && entry.name !== entry.email ? `${entry.name} <${entry.email}>` : entry.email,
                  ) ?? [],
              }
            : ready.contacts
              ? {
                  suggest: (text: string) =>
                    suggestAddresses(ready.contacts as NonNullable<Ready['contacts']>, text),
                }
              : {})}
          onClose={() => {
            setCompose(null);
          }}
          onSent={(undo) => {
            setToast({ text: t.sent, ...(undo ? { undo } : {}) });
          }}
          onQueued={(kind) => {
            setToast({ text: kind === 'send' ? t.queuedToSend : t.draftSavedLocally });
          }}
          onUndone={() => {
            setToast({ text: t.undone });
          }}
        />
      ) : null}
      <PassphraseDialog translator={cryptoTranslator} cancel={t.cancel} />
      {helpOpen ? (
        <ShortcutsHelp
          t={t}
          bindings={bindings}
          onClose={() => {
            setHelpOpen(false);
          }}
        />
      ) : null}
      {folderDialog && settingsContext ? (
        <FolderManager
          t={t}
          mailboxes={state.mailboxes}
          actions={settingsContext.folderActions}
          creating={folderDialog === 'create'}
          onClose={() => {
            setFolderDialog(null);
          }}
        />
      ) : null}
      {unifiedOpen && ready ? (
        <UnifiedHost
          t={t}
          ready={ready}
          external={external}
          onOpenAccount={(id) => {
            setUnifiedOpen(false);
            setAccountId(id);
          }}
          onClose={() => {
            setUnifiedOpen(false);
          }}
        />
      ) : null}
      {assistantFor && assistantHost ? (
        <AssistantPanel
          t={t}
          conversation={assistantFor}
          host={assistantHost}
          onClose={() => {
            setAssistantFor(null);
          }}
          onDraft={(draft) => {
            const last = assistantFor[assistantFor.length - 1];
            setAssistantFor(null);
            setCompose(last ? { replyTo: last, own: [email], draft } : { draft });
          }}
        />
      ) : null}
      {toast ? (
        <div
          role="status"
          className="nm-enter fixed bottom-6 left-6 z-50 flex items-center gap-4 rounded-xl bg-raised px-5 py-3 shadow-lg"
        >
          <span>{toast.text}</span>
          {toast.undo ? (
            <button type="button" className="font-semibold text-accent" onClick={toast.undo}>
              {t.undo}
            </button>
          ) : null}
          <button
            type="button"
            aria-label={t.close}
            onClick={() => {
              setToast(null);
            }}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
