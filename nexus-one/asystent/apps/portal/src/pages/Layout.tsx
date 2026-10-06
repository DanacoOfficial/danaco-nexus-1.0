import { Button, Progress } from '@nexus/react';
import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useOutletContext } from 'react-router';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { navigation } from '../navigation';
import { useApi } from '../session';
import { useLoad } from '../ui';

export interface LayoutContext {
  /** Reloads the conversation list and usage after a chat changed them. */
  refresh: () => void;
}

export const useLayout = () => useOutletContext<LayoutContext>();

export function Layout() {
  const { t, number } = useI18n();
  const api = useApi();
  const location = useLocation();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const conversations = useLoad(
    () => call(api.client.GET('/v1/assistant/conversations', { params: { query: { limit: 30 } } })),
    [api],
  );
  const usage = useLoad(() => call(api.client.GET('/v1/assistant/usage')), [api]);
  const refresh = () => {
    conversations.reload();
    usage.reload();
  };

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    main.current?.querySelector<HTMLElement>('h1')?.focus();
  }, [location.pathname]);

  const link = (to: string, label: string, end = false) => (
    <NavLink
      to={to}
      end={end}
      className="nx-button w-full justify-start"
      data-variant="ghost"
      data-size="md"
    >
      <span className="nx-button__label truncate">{label}</span>
    </NavLink>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <a className="skip-link nx-button" data-variant="primary" data-size="sm" href="#content">
        <span className="nx-button__label">{t('app.skip')}</span>
      </a>
      <header className="flex items-center justify-between gap-4 border-b border-border-default bg-bg-surface px-4 py-3">
        <div className="flex items-center gap-3">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width={32} height={32} />
          <span className="font-semibold">{t('app.name')}</span>
        </div>
        <div className="flex items-center gap-2">
          <a className="nx-button" data-variant="ghost" data-size="sm" href="/">
            <span className="nx-button__label">{t('nav.account')}</span>
          </a>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              void api.signOut().then(() => navigation.assign('/signin'));
            }}
          >
            {t('nav.signOut')}
          </Button>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 md:flex-row">
        <nav aria-label={t('nav.main')} className="flex flex-col gap-4 md:w-64 md:shrink-0">
          <ul className="flex flex-col gap-1">
            <li>{link('/', t('nav.chat'), true)}</li>
            <li>{link('/tools', t('nav.tools'))}</li>
            <li>{link('/settings', t('nav.settings'))}</li>
          </ul>
          <section aria-labelledby="history" className="flex flex-col gap-1">
            <h2 id="history" className="px-2 text-sm font-semibold text-fg-muted">
              {t('nav.history')}
            </h2>
            {conversations.state.status === 'ready' ? (
              conversations.state.data.items.length ? (
                <ul className="flex flex-col gap-1">
                  {conversations.state.data.items.map((conversation) => (
                    <li key={conversation.id}>
                      {link(`/c/${conversation.id}`, conversation.title)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-2 text-sm text-fg-muted">{t('nav.historyEmpty')}</p>
              )
            ) : null}
          </section>
          {usage.state.status === 'ready' ? (
            <div className="flex flex-col gap-1 text-sm">
              <Progress
                value={Math.min(usage.state.data.tokens, usage.state.data.monthlyTokenLimit)}
                max={usage.state.data.monthlyTokenLimit}
                label={t('usage.label', {
                  used: number(usage.state.data.tokens),
                  limit: number(usage.state.data.monthlyTokenLimit),
                })}
              />
              <span className="text-fg-muted">
                {t('usage.label', {
                  used: number(usage.state.data.tokens),
                  limit: number(usage.state.data.monthlyTokenLimit),
                })}
              </span>
            </div>
          ) : null}
        </nav>
        <main id="content" ref={main} className="flex min-w-0 flex-1 flex-col gap-6">
          <Outlet context={{ refresh } satisfies LayoutContext} />
        </main>
      </div>
    </div>
  );
}
