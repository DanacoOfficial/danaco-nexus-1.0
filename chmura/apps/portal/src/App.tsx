import { useEffect, type ReactNode } from 'react';
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import type { CloudApi } from './api/client';
import { I18nProvider, pickLocale } from './i18n';
import { Backups } from './pages/Backups';
import { Files } from './pages/Files';
import { Layout } from './pages/Layout';
import { PublicShare } from './pages/PublicShare';
import { Trash } from './pages/Trash';
import { ApiProvider, RequireCloudSession } from './session';

export const routes: RouteObject[] = [
  { path: '/s/:token', element: <PublicShare /> },
  {
    path: '/',
    element: (
      <RequireCloudSession>
        <Layout />
      </RequireCloudSession>
    ),
    children: [
      { index: true, element: <Files /> },
      { path: 'f/:folderId', element: <Files /> },
      { path: 'trash', element: <Trash /> },
      { path: 'backups', element: <Backups /> },
    ],
  },
];

function Localized({ children }: { children: ReactNode }) {
  const locale = pickLocale(globalThis.navigator.languages);
  useEffect(() => {
    globalThis.document.documentElement.lang = locale;
  }, [locale]);
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}

export function App({
  api,
  router = createBrowserRouter(routes, { basename: '/cloud' }),
}: {
  api: CloudApi;
  router?: ReturnType<typeof createBrowserRouter>;
}) {
  return (
    <ApiProvider api={api}>
      <Localized>
        <RouterProvider router={router} />
      </Localized>
    </ApiProvider>
  );
}
