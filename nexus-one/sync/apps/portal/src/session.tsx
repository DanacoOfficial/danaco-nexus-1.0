import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { call, type Api } from './api/client';

type MeResponse = Awaited<ReturnType<typeof loadMe>>;
export type Me = MeResponse;

async function loadMe(api: Api) {
  return call(api.client.GET('/v1/me'));
}

export type SessionState =
  { status: 'loading' } | { status: 'anonymous' } | { status: 'authenticated'; me: MeResponse };

interface SessionValue {
  api: Api;
  state: SessionState;
  /** Adopts tokens from a completed sign-in and loads the profile. */
  signedIn(tokens: { accessToken: string; csrfToken: string }): Promise<void>;
  reload(): Promise<void>;
  signOut(): Promise<void>;
}

const SessionContext = createContext<SessionValue | undefined>(undefined);

/**
 * Restores the portal session after a page load: the refresh-token cookie survives reloads, the
 * access token does not, so the CSRF token is read from /v1/auth/session and a refresh is made.
 */
export function SessionProvider({ api, children }: { api: Api; children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  const reload = useCallback(async () => {
    try {
      setState({ status: 'authenticated', me: await loadMe(api) });
    } catch {
      api.forget();
      setState({ status: 'anonymous' });
    }
  }, [api]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const session = await call(api.client.GET('/v1/auth/session'));
        if (session.signedIn && session.csrfToken) {
          api.adopt({ csrfToken: session.csrfToken });
          if (await api.refresh()) {
            const me = await loadMe(api);
            if (active) setState({ status: 'authenticated', me });
            return;
          }
        }
      } catch {
        // An unreachable API leaves the visitor on the sign-in page, which reports the error.
      }
      if (active) setState({ status: 'anonymous' });
    })();
    return () => {
      active = false;
    };
  }, [api]);

  const signedIn = useCallback(
    async (tokens: { accessToken: string; csrfToken: string }) => {
      api.adopt(tokens);
      await reload();
    },
    [api, reload],
  );

  const signOut = useCallback(async () => {
    try {
      await call(api.client.POST('/v1/auth/logout'));
    } finally {
      api.forget();
      setState({ status: 'anonymous' });
    }
  }, [api]);

  const value = useMemo(
    () => ({ api, state, signedIn, reload, signOut }),
    [api, state, signedIn, reload, signOut],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession outside SessionProvider');
  return value;
}

/** Profile of the signed-in account; only used below the authenticated layout. */
export function useMe(): MeResponse {
  const { state } = useSession();
  if (state.status !== 'authenticated') throw new Error('useMe without an authenticated session');
  return state.me;
}
