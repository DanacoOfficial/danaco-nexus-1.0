import { useEffect, type ReactNode } from 'react';
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import type { AssistantApi } from './api/client';
import { I18nProvider, pickLocale } from './i18n';
import { Chat } from './pages/Chat';
import { Layout } from './pages/Layout';
import { Settings } from './pages/Settings';
import { Tools } from './pages/Tools';
import { ApiProvider, RequireSession } from './session';

export const routes: RouteObject[] = [
  {
    path: '/',
    element: (
      <RequireSession>
        <Layout />
      </RequireSession>
    ),
    children: [
      { index: true, element: <Chat /> },
      { path: 'c/:conversationId', element: <Chat /> },
      { path: 'tools', element: <Tools /> },
      { path: 'settings', element: <Settings /> },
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
  router = createBrowserRouter(routes, { basename: '/assistant' }),
}: {
  api: AssistantApi;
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
