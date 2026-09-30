import { Spinner } from '@nexus/react';
import { useEffect, type ReactNode } from 'react';
import {
  createBrowserRouter,
  Navigate,
  RouterProvider,
  useLocation,
  useSearchParams,
  type RouteObject,
} from 'react-router';
import { safeNext } from './pages/auth/AuthLayout';
import type { Api } from './api/client';
import { I18nProvider, pickLocale } from './i18n';
import { Activity } from './pages/Activity';
import { Mfa } from './pages/auth/Mfa';
import { ForgotPassword, Register, ResetPassword, VerifyEmail } from './pages/auth/Recovery';
import { SignIn } from './pages/auth/SignIn';
import { Layout } from './pages/Layout';
import { Organizations } from './pages/Organizations';
import { Privacy } from './pages/Privacy';
import { Profile } from './pages/Profile';
import { Security } from './pages/Security';
import { Sessions } from './pages/Sessions';
import { Subscription } from './pages/Subscription';
import { SessionProvider, useSession } from './session';

function RequireSession({ children }: { children: ReactNode }) {
  const { state } = useSession();
  const location = useLocation();
  if (state.status === 'loading')
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size="lg" label="Loading" />
      </div>
    );
  if (state.status === 'anonymous') {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/signin?next=${encodeURIComponent(next)}`} replace />;
  }
  return <>{children}</>;
}

/** Paths the Account API serves on the portal origin: the browser's OAuth authorization. */
export function isServerPath(path: string): boolean {
  return path.startsWith('/oauth2/');
}

/** Full page loads leave the single-page app; tests replace this. */
export const documentNavigation = {
  replace: (url: string) => window.location.replace(url),
};

/** Goes to `to` inside the portal, or loads it from the server when the API serves it. */
function Continue({ to }: { to: string }) {
  const server = isServerPath(to);
  useEffect(() => {
    if (server) documentNavigation.replace(to);
  }, [server, to]);
  return server ? (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner size="lg" label="Loading" />
    </div>
  ) : (
    <Navigate to={to} replace />
  );
}

/**
 * Signed-out pages send a visitor who is signed in to the requested destination; this also ends
 * a sign-in, because the session becomes authenticated while the sign-in page is still mounted.
 */
function SignedOut({ children }: { children: ReactNode }) {
  const { state } = useSession();
  const [params] = useSearchParams();
  return state.status === 'authenticated' ? (
    <Continue to={safeNext(params.get('next'))} />
  ) : (
    <>{children}</>
  );
}

export const routes: RouteObject[] = [
  {
    path: '/signin',
    element: (
      <SignedOut>
        <SignIn />
      </SignedOut>
    ),
  },
  {
    path: '/signin/mfa',
    element: (
      <SignedOut>
        <Mfa />
      </SignedOut>
    ),
  },
  {
    path: '/register',
    element: (
      <SignedOut>
        <Register />
      </SignedOut>
    ),
  },
  { path: '/verify-email', element: <VerifyEmail /> },
  { path: '/forgot-password', element: <ForgotPassword /> },
  { path: '/reset-password', element: <ResetPassword /> },
  {
    path: '/',
    element: (
      <RequireSession>
        <Layout />
      </RequireSession>
    ),
    children: [
      { index: true, element: <Profile /> },
      { path: 'security', element: <Security /> },
      { path: 'sessions', element: <Sessions /> },
      { path: 'subscription', element: <Subscription /> },
      { path: 'privacy', element: <Privacy /> },
      { path: 'organizations', element: <Organizations /> },
      { path: 'activity', element: <Activity /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

/** Language: the account's choice once signed in, otherwise the browser's. */
function Localized({ children }: { children: ReactNode }) {
  const { state } = useSession();
  const locale = pickLocale(
    state.status === 'authenticated' ? state.me.locale : undefined,
    globalThis.navigator.languages,
  );
  useEffect(() => {
    globalThis.document.documentElement.lang = locale;
  }, [locale]);
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}

export function App({
  api,
  router = createBrowserRouter(routes),
}: {
  api: Api;
  router?: ReturnType<typeof createBrowserRouter>;
}) {
  return (
    <SessionProvider api={api}>
      <Localized>
        <RouterProvider router={router} />
      </Localized>
    </SessionProvider>
  );
}
