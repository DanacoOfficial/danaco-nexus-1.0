import { Spinner } from '@nexus/react';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AssistantApi } from './api/client';
import { useI18n } from './i18n';
import { navigation } from './navigation';

const ApiContext = createContext<AssistantApi | undefined>(undefined);

export function useApi(): AssistantApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error('useApi outside ApiProvider');
  return api;
}

export function ApiProvider({ api, children }: { api: AssistantApi; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

/**
 * Signed-in area: restores the Account session (ADR-0023) and otherwise sends the visitor to the
 * Account sign-in page, which returns here afterwards.
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const api = useApi();
  const { t } = useI18n();
  const [state, setState] = useState<'loading' | 'ready'>('loading');
  useEffect(() => {
    let active = true;
    void api.start().then((signedIn) => {
      if (!active) return;
      if (signedIn) setState('ready');
      else
        navigation.assign(
          `/signin?next=${encodeURIComponent(globalThis.location.pathname + globalThis.location.search)}`,
        );
    });
    return () => {
      active = false;
    };
  }, [api]);
  if (state === 'loading')
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size="lg" label={t('common.loading')} />
      </div>
    );
  return <>{children}</>;
}
