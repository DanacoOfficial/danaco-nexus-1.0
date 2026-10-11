import { useCallback, useEffect, useMemo, useState } from 'react';
import { check } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { Button, EmptyState, ToastProvider } from '@nexus-mail/design-system/web';

import {
  type AuthState,
  createClientTranslator,
  describeError,
  type MailAccount,
  uiLabels,
} from '@nexus-mail/client-core';
import { AppShell } from '../components/app-shell/app-shell.js';
import { SignInScreen } from '../components/sign-in-screen/sign-in-screen.js';
import { I18nProvider } from '../i18n.js';
import { auth, forgetMailToken, openAccount } from '../runtime.js';
import { effectiveLocale, effectiveTheme, loadSettings, saveSettings, type Settings } from '../settings.js';
import { type Incoming, tauriShell } from '../shell.js';
import { routeIncoming } from '../incoming-router.js';

import { UpdateService } from '../updates.js';

const updates = new UpdateService({
  check: async () => {
    const update = await check();
    return update ? { version: update.version, downloadAndInstall: () => update.downloadAndInstall() } : null;
  },
  relaunch,
});

function useSystemDark(): boolean {
  const query = useMemo(() => window.matchMedia('(prefers-color-scheme: dark)'), []);
  const [dark, setDark] = useState(query.matches);
  useEffect(() => {
    const listener = (event: MediaQueryListEvent) => {
      setDark(event.matches);
    };
    query.addEventListener('change', listener);
    return () => {
      query.removeEventListener('change', listener);
    };
  }, [query]);
  return dark;
}

export function MainWindow() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings(localStorage));
  const systemDark = useSystemDark();
  const theme = effectiveTheme(settings, systemDark);
  const translator = useMemo(
    () =>
      createClientTranslator(
        effectiveLocale(settings, navigator.languages),
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      ),
    [settings],
  );
  const [state, setState] = useState<AuthState>(auth.state);
  const [failure, setFailure] = useState<unknown>(null);
  const [queue, setQueue] = useState<Incoming[]>([]);

  useEffect(() => {
    document.documentElement.dataset['theme'] = theme;
    document.documentElement.lang = translator.locale;
  }, [theme, translator]);

  const changeSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      saveSettings(localStorage, next);
      return next;
    });
  }, []);

  useEffect(() => auth.subscribe(setState), []);
  useEffect(() => {
    void auth.restore().catch((error: unknown) => {
      setFailure(error);
      setState('signed-out');
    });
  }, []);

  useEffect(() => {
    const handle = (item: Incoming) =>
      routeIncoming(item, {
        authCallback: (url) =>
          auth.handleCallback(url).catch((error: unknown) => {
            setFailure(error);
          }),
        mailto: () => {
          setQueue((current) => [...current, item]);
        },
        file: () => {
          setQueue((current) => [...current, item]);
        },
      });
    let stop: (() => void) | undefined;
    let closed = false;
    void tauriShell
      .onIncoming((item) => void handle(item))
      .then((unlisten) => {
        if (closed) unlisten();
        else stop = unlisten;
      });
    void tauriShell.uiReady().then((items) => {
      for (const item of items) void handle(item);
    });
    return () => {
      closed = true;
      stop?.();
    };
  }, []);

  const signOut = useCallback(() => {
    forgetMailToken();
    void auth.signOut().catch(setFailure);
  }, []);
  const expired = useCallback(() => {
    forgetMailToken();
    auth.expire();
  }, []);
  const handled = useCallback((item: Incoming) => {
    setQueue((current) => current.filter((entry) => entry !== item));
  }, []);

  return (
    <I18nProvider translator={translator}>
      <ToastProvider
        {...uiLabels(translator).notifications}
        regionLabel={translator.t('notifications.region')}
        dismissLabel={translator.t('notifications.dismiss')}
      >
        {state === 'signed-in' ? (
          <AccountGate
            key="account"
            render={(account) => (
              <AppShell
                account={account}
                translator={translator}
                settings={settings}
                changeSettings={changeSettings}
                dark={theme !== 'light'}
                updates={updates}
                incoming={queue}
                onIncomingHandled={handled}
                onSignedOut={expired}
                onSignOut={signOut}
              />
            )}
            onSignedOut={expired}
            retryLabel={translator.t('actions.retry')}
            translate={translator.t}
          />
        ) : state === 'unknown' ? (
          <EmptyState title={translator.t('states.loading')} />
        ) : (
          <SignInScreen
            translator={translator}
            waiting={state === 'waiting'}
            failure={failure}
            onSignIn={() => {
              setFailure(null);
              void auth.begin().catch((error: unknown) => {
                setFailure(error);
              });
            }}
            onCancel={() => {
              auth.cancel();
            }}
          />
        )}
      </ToastProvider>
    </I18nProvider>
  );
}

interface AccountGateProps {
  render: (account: MailAccount) => React.ReactNode;
  onSignedOut: () => void;
  retryLabel: string;
  translate: (key: never, params?: never) => string;
}

/** Opens the mail account once signed in; a failed opening is explained with a way to try again. */
function AccountGate({ render, onSignedOut, retryLabel, translate }: AccountGateProps) {
  const [account, setAccount] = useState<MailAccount | null>(null);
  const [problem, setProblem] = useState<{ text: string; retry: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const t = translate as unknown as (key: string, params?: Record<string, string>) => string;

  useEffect(() => {
    let current = true;
    openAccount().then(
      (opened) => {
        if (current) {
          setAccount(opened);
          setProblem(null);
        }
      },
      (error: unknown) => {
        const human = describeError(error);
        if (human.signIn) onSignedOut();
        if (current) setProblem({ text: t(human.key, human.params), retry: human.retry });
      },
    );
    return () => {
      current = false;
    };
  }, [attempt, onSignedOut, t]);

  if (account) return <>{render(account)}</>;
  if (problem) {
    return (
      <EmptyState
        title={problem.text}
        {...(problem.retry
          ? {
              action: (
                <Button
                  onClick={() => {
                    setAttempt((value) => value + 1);
                  }}
                >
                  {retryLabel}
                </Button>
              ),
            }
          : {})}
      />
    );
  }
  return <EmptyState title={t('states.loading')} />;
}
