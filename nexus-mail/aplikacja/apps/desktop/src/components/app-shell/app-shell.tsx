import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';
import { Button, CountBadge, EmptyState, Logo } from '@nexus-mail/design-system/web';
import { logoMark } from '../../brand.js';
import {
  type ClientTranslator,
  mailboxWithRole,
  type MailAccount,
  parseIcs,
  type MessageView,
} from '@nexus-mail/client-core';
import { AppServicesProvider, type AppServices } from '../../app-context.js';
import type { ComposeSeed } from '@nexus-mail/client-core';
import { parseEml } from '../../eml.js';
import { useLoad } from '@nexus-mail/client-core/react';
import { startPushStream } from '../../push-stream.js';
import type { Settings } from '../../settings.js';
import { type Incoming, tauriShell } from '../../shell.js';
import { UnreadTracker } from '../../unread.js';
import type { UpdateService } from '../../updates.js';
import { AssistantSidebar } from '../assistant-sidebar/assistant-sidebar.js';
import { CalendarView } from '../calendar-view/calendar-view.js';
import { ContactsView } from '../contacts-view/contacts-view.js';
import { FileViewer, type OpenedFile } from '../file-viewer/file-viewer.js';
import { MailView } from '../mail-view/mail-view.js';
import { NotesView } from '../notes-view/notes-view.js';
import { SettingsView } from '../settings-view/settings-view.js';
import { TasksView } from '../tasks-view/tasks-view.js';
import './app-shell.css';

export type ModuleId = 'mail' | 'calendar' | 'tasks' | 'contacts' | 'notes' | 'settings';

const MODULES: readonly ModuleId[] = ['mail', 'calendar', 'tasks', 'contacts', 'notes', 'settings'];

export interface AppShellProps {
  account: MailAccount;
  translator: ClientTranslator;
  settings: Settings;
  changeSettings: (patch: Partial<Settings>) => void;
  dark: boolean;
  updates: UpdateService;
  /** `mailto:` links and files that arrived from the system while the shell was open. */
  incoming: readonly Incoming[];
  onIncomingHandled: (item: Incoming) => void;
  onSignedOut: () => void;
  onSignOut: () => void;
}

export function AppShell(props: AppShellProps) {
  const { account, translator, settings, dark, incoming, onIncomingHandled } = props;
  const t = translator.t;
  const [module, setModule] = useState<ModuleId>('mail');
  const [mailboxVersion, setMailboxVersion] = useState(0);
  const [mailRevision, setMailRevision] = useState(0);
  const [online, setOnline] = useState(true);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantMessage, setAssistantMessage] = useState<MessageView | null>(null);
  const [file, setFile] = useState<OpenedFile | null>(null);

  const mailboxLoad = useLoad(async () => (await account.mail.mailboxes()).list, [account, mailboxVersion]);
  const identityLoad = useLoad(async () => {
    const [identities, session] = await Promise.all([account.mail.identities(), account.client.connect()]);
    return { identities: identities.list, username: session.username };
  }, [account]);
  const mailboxes = mailboxLoad.status === 'ready' ? mailboxLoad.data : [];
  const identities = identityLoad.status === 'ready' ? identityLoad.data.identities : [];
  const ownAddress =
    identityLoad.status === 'ready' ? (identities[0]?.email ?? identityLoad.data.username) : '';

  const refreshMailboxes = useCallback(() => {
    setMailboxVersion((value) => value + 1);
  }, []);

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

  const inboxUnread = mailboxWithRole(mailboxes, 'inbox')?.unreadEmails;
  useEffect(() => {
    if (inboxUnread !== undefined) void tracker.update(inboxUnread).catch(() => undefined);
  }, [inboxUnread, tracker]);

  useEffect(
    () =>
      startPushStream(account.client, {
        types: ['Email', 'Mailbox', 'CalendarEvent'],
        onChange: () => {
          setMailRevision((value) => value + 1);
          refreshMailboxes();
        },
        onConnection: setOnline,
      }),
    [account, refreshMailboxes],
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

  const services: AppServices = {
    account,
    translator,
    settings,
    changeSettings: props.changeSettings,
    ownAddress,
    identities,
    mailboxes,
    refreshMailboxes,
    mailRevision,
    openCompose,
    signedOut: props.onSignedOut,
    signOut: props.onSignOut,
  };

  const moduleName: Record<ModuleId, string> = {
    mail: t('modules.mail'),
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
            <Logo mark={logoMark} label="Nexus Mail" />
          </div>
          {MODULES.map((id) => (
            <button
              key={id}
              type="button"
              className="app-shell-module"
              aria-current={module === id ? 'page' : undefined}
              onClick={() => {
                setModule(id);
              }}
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
          {!online ? (
            <p className="app-shell-offline" role="status">
              {t('app.offlineBanner')}
            </p>
          ) : null}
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
      <FileViewer
        file={file}
        dark={dark}
        onClose={() => {
          setFile(null);
        }}
      />
    </AppServicesProvider>
  );
}
