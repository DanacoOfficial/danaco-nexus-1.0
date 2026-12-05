// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/windows/compose-host.tsx
// Responsibility:   Implements compose-host.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useMemo, useState } from 'react';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { Button, EmptyState, ToastProvider } from '@nexus-mail/design-system/web';
import { createClientTranslator, describeError, type MailAccount } from '@nexus-mail/client-core';
import { ComposeWindow } from '../components/compose-window/compose-window.js';
import type { ComposeSeed } from '@nexus-mail/client-core';
import { I18nProvider } from '../i18n.js';
import { JmapNetworkError } from '@nexus-mail/jmap-client';
import { rememberedAccount } from '../data/replica.js';
import { auth, openAccount, openOfflineAccount } from '../runtime.js';
import { effectiveLocale, effectiveTheme, loadSettings } from '../settings.js';
import { tauriShell } from '../shell.js';

interface Ready {
  account: MailAccount;
  seed: ComposeSeed;
}

/**
 * A message window is a separate page with its own JavaScript: it reads the signed-in session from the key
 * store, opens the account and takes the seed the shell kept for it.
 */
export function ComposeHost() {
  const settings = useMemo(() => loadSettings(localStorage), []);
  const translator = useMemo(
    () =>
      createClientTranslator(
        effectiveLocale(settings, navigator.languages),
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      ),
    [settings],
  );
  const [ready, setReady] = useState<Ready | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset['theme'] = effectiveTheme(settings, dark);
    document.documentElement.lang = translator.locale;
    (async () => {
      if ((await auth.restore()) !== 'signed-in') throw new Error('signed-out');
      // Without the server the window opens on the copy of the last session, and the message waits in the outbox.
      const opened = openAccount().catch((error: unknown) => {
        const remembered = rememberedAccount(localStorage);
        if (error instanceof JmapNetworkError && remembered) return openOfflineAccount(remembered);
        throw error;
      });
      const [account, seed] = await Promise.all([opened, tauriShell.takeComposeSeed()]);
      setReady({ account, seed: (seed ?? { kind: 'new' }) as ComposeSeed });
    })().catch((error: unknown) => {
      const human =
        error instanceof Error && error.message === 'signed-out'
          ? { key: 'errors.signedOut' as const, params: undefined }
          : describeError(error);
      setProblem(translator.t(human.key, human.params));
    });
  }, [settings, translator]);

  return (
    <I18nProvider translator={translator}>
      <ToastProvider
        regionLabel={translator.t('notifications.region')}
        dismissLabel={translator.t('notifications.dismiss')}
      >
        {ready ? (
          <ComposeWindow account={ready.account} translator={translator} seed={ready.seed} />
        ) : problem ? (
          <EmptyState
            title={problem}
            action={
              <Button onClick={() => void getCurrentWebviewWindow().close()}>
                {translator.t('actions.close')}
              </Button>
            }
          />
        ) : (
          <EmptyState title={translator.t('states.loading')} />
        )}
      </ToastProvider>
    </I18nProvider>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
