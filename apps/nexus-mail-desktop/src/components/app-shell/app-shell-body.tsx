// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/app-shell/app-shell-body.tsx
// Responsibility:   Implements app-shell-body.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';
import { Button, CountBadge, EmptyState, Select, useToast } from '@nexus-mail/design-system/web';
import {
  calendarZone,
  type ComposeSeed,
  createEventFromMessage,
  createTaskFromMessage,
  mailboxWithRole,
  type MailAccount,
  parseIcs,
  plannerCalendar,
  ReminderScheduler,
} from '@nexus-mail/client-core';
import type { MessageView } from '@nexus-mail/client-core';
import { useLoad } from '@nexus-mail/client-core/react';
import { type CalendarFeed, DEFAULT_SETTINGS } from '@nexus-mail/jmap-client';
import type { ShortcutAction } from '@nexus-mail/domain';
import { AppServicesProvider, type AppServices } from '../../app-context.js';
import { loadCategories, loadIdentities, loadUserSettings } from '../../data/account-data.js';
import type { Replica } from '../../data/replica.js';
import { useBackgroundSync } from '../../data/use-background-sync.js';
import { parseEml } from '../../eml.js';
import { startPushStream } from '../../push-stream.js';
import { externalAccounts } from '../../runtime.js';
import { tauriShell } from '../../shell.js';
import { UnreadTracker } from '../../unread.js';
import { AssistantSidebar } from '../assistant-sidebar/assistant-sidebar.js';
import { CalendarView } from '../calendar-view/calendar-view.js';
import { ContactsView } from '../contacts-view/contacts-view.js';
import { FileViewer, type OpenedFile } from '../file-viewer/file-viewer.js';
import { draggedIds, MESSAGE_DRAG_TYPE } from '../folder-list/folder-list.js';
import { MailView } from '../mail-view/mail-view.js';
import { NotesView } from '../notes-view/notes-view.js';
import { OutboxNotice } from '../outbox-notice/outbox-notice.js';
import { SettingsView } from '../settings-view/settings-view.js';
import { PassphraseDialog } from '../passphrase-dialog/passphrase-dialog.js';
import { ShortcutsHelp, useShortcuts } from '../shortcuts/shortcuts.js';
import { TasksView } from '../tasks-view/tasks-view.js';
import { UnifiedView } from '../unified-view/unified-view.js';
import type { AppShellProps } from './app-shell.js';
import './app-shell.css';

export type ModuleId = 'mail' | 'unified' | 'calendar' | 'tasks' | 'contacts' | 'notes' | 'settings';

const MODULES: readonly ModuleId[] = [
  'mail',
  'unified',
  'calendar',
  'tasks',
  'contacts',
  'notes',
  'settings',
];

export interface AppShellBodyProps extends AppShellProps {
  shownAccount: MailAccount;
  replica: Replica;
  ownReplica: Replica;
  switchMailbox: (accountId: string) => void;
}

export function AppShellBody(props: AppShellBodyProps) {
  const {
    account,
    shownAccount,
    replica,
    ownReplica,
    translator,
    settings,
    dark,
    incoming,
    onIncomingHandled,
  } = props;
  const t = translator.t;
  const toast = useToast();
  const [module, setModule] = useState<ModuleId>('mail');
  const [mailboxVersion, setMailboxVersion] = useState(0);
  const [categoryVersion, setCategoryVersion] = useState(0);
  const [settingsVersion, setSettingsVersion] = useState(0);
  const [mailRevision, setMailRevision] = useState(0);
  const [syncOnline, setSyncOnline] = useState(!account.offline);
  const [waiting, setWaiting] = useState(0);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantMessage, setAssistantMessage] = useState<MessageView | null>(null);
  const [file, setFile] = useState<OpenedFile | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const mailShortcuts = useRef<((action: ShortcutAction) => void) | null>(null);
  const pendingShortcut = useRef<ShortcutAction | null>(null);
  const pendingMailSearch = useRef<string | null>(null);
  const collaboration = ownReplica.collaboration;

  const mailboxLoad = useLoad(() => replica.repository.mailboxes(), [replica, mailboxVersion]);
  const identityLoad = useLoad(() => loadIdentities(shownAccount, localStorage), [shownAccount]);
  const categoryLoad = useLoad(() => loadCategories(account, localStorage), [account, categoryVersion]);
  const settingsLoad = useLoad(() => loadUserSettings(account, localStorage), [account, settingsVersion]);
  const choicesLoad = useLoad(() => account.accessibleMailboxes().catch(() => []), [account]);
  const mailboxes = mailboxLoad.status === 'ready' ? mailboxLoad.data : [];
  const identities = identityLoad.status === 'ready' ? identityLoad.data : [];
  const categories = categoryLoad.status === 'ready' ? categoryLoad.data : [];
  // While the settings are read again after a change, the last ones stay in force.
  const lastSettings = useRef(DEFAULT_SETTINGS);
  if (settingsLoad.status === 'ready') lastSettings.current = settingsLoad.data;
  const userSettings = lastSettings.current;
  const mailboxChoices = choicesLoad.status === 'ready' ? choicesLoad.data : [];
  const ownAddress = identities[0]?.email ?? '';

  const refreshMailboxes = useCallback(() => {
    setMailboxVersion((value) => value + 1);
  }, []);

  const sync = useBackgroundSync({
    account: shownAccount,
    replica,
    ownAccount: account,
    ownReplica,
    onChanged: () => {
      setMailRevision((value) => value + 1);
      refreshMailboxes();
    },
    onOnline: setSyncOnline,
    onDelivered: (count) => {
      toast.show({ title: t('offline.delivered', { count }), tone: 'success' });
    },
    onWoken: (count) => {
      toast.show({ title: t('tools.woken', { count }) });
    },
    onWaiting: setWaiting,
  });

  const runNow = useRef(sync.runNow);
  runNow.current = sync.runNow;

  useEffect(() => {
    if (!collaboration) return;
    void (async () => {
      const feeds = await account
        .settings()
        .then((api) => api.load())
        .then((loaded) => loaded.calendarFeeds)
        .catch(() => []);
      await Promise.all([
        collaboration.planner?.start(feeds),
        collaboration.people?.start(),
        collaboration.notes.start(),
      ]);
    })();
  }, [account, collaboration]);

  // Calendars from the web the person subscribed to (here or in another client) are read again when the list changes.
  const feedKey = settingsLoad.status === 'ready' ? JSON.stringify(settingsLoad.data.calendarFeeds) : null;
  useEffect(() => {
    if (feedKey !== null) void collaboration?.planner?.refreshFeeds(JSON.parse(feedKey) as CalendarFeed[]);
  }, [collaboration, feedKey]);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const translatorRef = useRef(translator);
  translatorRef.current = translator;
  const tracker = useMemo(
    () =>
      new UnreadTracker(
        {
          isForeground: () => document.hasFocus() && document.visibilityState === 'visible',
          setUnread: (count, tooltip) => tauriShell.setUnread(count, tooltip),
          notify: async (title, body) => {
            if (!(await isPermissionGranted()) && (await requestPermission()) !== 'granted') return;
            sendNotification({ title, body });
          },
        },
        () => translatorRef.current,
        () => settingsRef.current.notifications,
      ),
    [],
  );

  // The reminders of events and tasks are shown when they fall due, and those that fell due while the app was closed.
  const reminderPlanner = collaboration?.planner ?? null;
  const reminderZone = calendarZone(userSettings, Intl.DateTimeFormat().resolvedOptions().timeZone);
  useEffect(() => {
    if (!reminderPlanner) return undefined;
    const scheduler = new ReminderScheduler({
      events: () => reminderPlanner.snapshot().objects,
      ready: () => reminderPlanner.snapshot().loaded,
      zone: () => reminderZone,
      storage: localStorage,
      notify: (reminder) => {
        const when = reminder.subjectAt.toLocaleTimeString(translatorRef.current.locale, {
          hour: '2-digit',
          minute: '2-digit',
        });
        toast.show({ title: `${reminder.title} · ${when}` });
        if (!settingsRef.current.notifications) return;
        void (async () => {
          if (!(await isPermissionGranted()) && (await requestPermission()) !== 'granted') return;
          sendNotification({ title: reminder.title, body: reminder.location ? `${when} · ${reminder.location}` : when });
        })();
      },
    });
    return scheduler.start();
  }, [reminderPlanner, reminderZone, toast]);

  const inboxUnread = mailboxWithRole(mailboxes, 'inbox')?.unreadEmails;
  useEffect(() => {
    if (inboxUnread !== undefined && shownAccount === account)
      void tracker.update(inboxUnread).catch(() => undefined);
  }, [inboxUnread, tracker, shownAccount, account]);

  useEffect(
    () =>
      startPushStream(shownAccount.client, {
        types: '*',
        onChange: (change) => {
          void replica.repository.onPush(change).then(() => {
            setMailRevision((value) => value + 1);
            refreshMailboxes();
            runNow.current();
          });
        },
        onConnection: (connected) => {
          if (connected) runNow.current();
        },
      }),
    [shownAccount, replica, refreshMailboxes],
  );

  useEffect(() => {
    void tauriShell.setTrayLabels({ open: t('tray.open'), compose: t('tray.compose'), quit: t('tray.quit') });
  }, [t]);

  useEffect(() => {
    void tauriShell.setCloseToTray(settings.closeToTray);
  }, [settings.closeToTray]);

  const openCompose = useCallback((seed: ComposeSeed) => {
    void tauriShell.openCompose(seed);
  }, []);

  /** Messages dropped on "Tasks" or "Calendar" become a task or an event named after each message. */
  const dropMessages = (target: 'tasks' | 'calendar', ids: readonly string[]) => {
    const planner = collaboration?.planner;
    if (!planner) return;
    const calendar = plannerCalendar(planner);
    const zone = calendarZone(userSettings, Intl.DateTimeFormat().resolvedOptions().timeZone);
    for (const id of ids) {
      void replica.repository
        .message(id)
        .then((email) => {
          const subject = email?.subject ?? t('mail.noSubject');
          return target === 'tasks'
            ? createTaskFromMessage(calendar, subject, zone)
            : createEventFromMessage(calendar, subject, new Date(), zone);
        })
        .then(
          () => {
            toast.show({ title: t(target === 'tasks' ? 'mail.taskCreated' : 'mail.eventCreated') });
          },
          () => {
            toast.show({ title: t('mail.itemFailed'), tone: 'danger' });
          },
        );
    }
  };

  const runShortcut = useCallback(
    (action: ShortcutAction) => {
      const modules: Partial<Record<ShortcutAction, ModuleId>> = {
        goMail: 'mail',
        goCalendar: 'calendar',
        goTasks: 'tasks',
        goContacts: 'contacts',
        goNotes: 'notes',
        goSettings: 'settings',
      };
      const target = modules[action];
      if (target) {
        setModule(target);
        return;
      }
      if (action === 'compose') openCompose({ kind: 'new' });
      else if (action === 'help') setHelpOpen(true);
      else if (mailShortcuts.current) mailShortcuts.current(action);
      else if (action.startsWith('go')) {
        // A folder is opened from the mail screen: show it and let it take the action once it is there.
        pendingShortcut.current = action;
        setModule('mail');
      }
    },
    [openCompose],
  );
  useShortcuts(settings.shortcuts, runShortcut);

  useEffect(() => {
    if (module !== 'mail' || pendingShortcut.current === null) return;
    const action = pendingShortcut.current;
    pendingShortcut.current = null;
    mailShortcuts.current?.(action);
  }, [module]);

  useEffect(() => {
    for (const item of incoming) {
      onIncomingHandled(item);
      if (item.kind === 'mailto') openCompose({ kind: 'mailto', url: item.url });
      else if (item.kind === 'file') {
        void tauriShell.readFile(item.path).then(async (raw) => {
          if (item.extension === 'eml') setFile({ kind: 'eml', raw, opened: await parseEml(raw) });
          else setFile({ kind: 'ics', events: parseIcs(new TextDecoder().decode(raw)) });
        });
      }
    }
  }, [incoming, onIncomingHandled, openCompose]);

  if (!collaboration) return <EmptyState title={t('states.loading')} />;

  const services: AppServices = {
    account: shownAccount,
    replica,
    collaboration,
    ownAccount: account,
    translator,
    settings,
    changeSettings: props.changeSettings,
    ownAddress,
    identities,
    mailboxes,
    refreshMailboxes,
    mailRevision,
    online: syncOnline && !account.offline,
    externalAccounts,
    categories,
    reloadCategories: () => {
      setCategoryVersion((value) => value + 1);
    },
    userSettings,
    reloadUserSettings: () => {
      setSettingsVersion((value) => value + 1);
    },
    mailboxChoices,
    switchMailbox: (id) => {
      props.switchMailbox(id);
      setModule('mail');
    },
    openCompose,
    mailShortcuts,
    pendingMailSearch,
    openNoteLink: (link) => {
      if (link.type === 'message') {
        pendingMailSearch.current = link.title;
        setModule('mail');
      } else setModule('calendar');
    },
    signedOut: props.onSignedOut,
    signOut: props.onSignOut,
  };

  const moduleName: Record<ModuleId, string> = {
    mail: t('modules.mail'),
    unified: t('unified.title'),
    calendar: t('modules.calendar'),
    tasks: t('modules.tasks'),
    contacts: t('modules.contacts'),
    notes: t('modules.notes'),
    settings: t('modules.settings'),
  };

  return (
    <AppServicesProvider value={services}>
      <div className="app-shell">
        <nav className="app-shell-nav" aria-label={t('app.navigation')}>
          <div className="app-shell-brand">
            <span className="app-shell-product">Nexus Mail</span>
          </div>
          {mailboxChoices.length > 1 ? (
            <Select
              label={t('shared.mailbox')}
              value={shownAccount.mail.accountId}
              options={mailboxChoices.map((choice) => ({
                value: choice.id,
                label: choice.personal ? t('shared.own') : choice.name,
              }))}
              onChange={(event) => {
                services.switchMailbox(event.target.value);
              }}
            />
          ) : null}
          {MODULES.map((id) => (
            <button
              key={id}
              type="button"
              className="app-shell-module"
              aria-current={module === id ? 'page' : undefined}
              onClick={() => {
                setModule(id);
              }}
              {...(id === 'tasks' || id === 'calendar'
                ? {
                    onDragOver: (event: React.DragEvent) => {
                      if (event.dataTransfer.types.includes(MESSAGE_DRAG_TYPE)) event.preventDefault();
                    },
                    onDrop: (event: React.DragEvent) => {
                      const ids = draggedIds(event);
                      if (ids.length === 0) return;
                      event.preventDefault();
                      dropMessages(id, ids);
                    },
                  }
                : {})}
            >
              <span>{moduleName[id]}</span>
              {id === 'mail' && inboxUnread ? (
                <CountBadge count={inboxUnread} label={t('mail.unread')} />
              ) : null}
            </button>
          ))}
          <div className="app-shell-spacer" />
          <Button
            variant={assistantOpen ? 'primary' : 'ghost'}
            onClick={() => {
              setAssistantOpen((open) => !open);
            }}
          >
            {t('assistant.name')}
          </Button>
        </nav>
        <main className="app-shell-main">
          {!services.online ? (
            <p className="app-shell-offline" role="status">
              {t('app.offlineBanner')}
              {waiting > 0 ? ` ${t('offline.waiting', { count: waiting })}` : ''}
            </p>
          ) : null}
          <OutboxNotice outbox={ownReplica.outbox} revision={mailRevision} onRetry={sync.runNow} />
          <div className="app-shell-view">
            {mailboxLoad.status === 'failed' ? (
              <EmptyState
                title={t(mailboxLoad.error.key, mailboxLoad.error.params)}
                action={<Button onClick={mailboxLoad.reload}>{t('actions.retry')}</Button>}
              />
            ) : module === 'mail' ? (
              <MailView
                dark={dark}
                onAssistant={(view) => {
                  setAssistantMessage(view);
                  setAssistantOpen(true);
                }}
              />
            ) : module === 'unified' ? (
              <UnifiedView dark={dark} />
            ) : module === 'calendar' ? (
              <CalendarView />
            ) : module === 'tasks' ? (
              <TasksView />
            ) : module === 'contacts' ? (
              <ContactsView />
            ) : module === 'notes' ? (
              <NotesView />
            ) : (
              <SettingsView updates={props.updates} />
            )}
          </div>
        </main>
        {assistantOpen ? (
          <div className="app-shell-assistant">
            <AssistantSidebar
              message={assistantMessage}
              onClose={() => {
                setAssistantOpen(false);
              }}
            />
          </div>
        ) : null}
      </div>
      {helpOpen ? (
        <ShortcutsHelp
          onClose={() => {
            setHelpOpen(false);
          }}
        />
      ) : null}
      <FileViewer
        file={file}
        dark={dark}
        onClose={() => {
          setFile(null);
        }}
      />
      <PassphraseDialog translator={translator} />
    </AppServicesProvider>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
