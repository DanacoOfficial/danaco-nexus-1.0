import { Button, Progress } from '@nexus/react';
import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { call } from '../api/client';
import { useI18n, type MessageKey } from '../i18n';
import { navigation } from '../navigation';
import { useApi } from '../session';
import { useLoad } from '../ui';

const SECTIONS: [string, MessageKey][] = [
  ['/', 'nav.files'],
  ['/trash', 'nav.trash'],
  ['/backups', 'nav.backups'],
];

export function Layout() {
  const { t, bytes } = useI18n();
  const api = useApi();
  const location = useLocation();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const usage = useLoad(() => call(api.client.GET('/v1/usage')), [api, location.pathname]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    main.current?.querySelector<HTMLElement>('h1')?.focus();
  }, [location.pathname]);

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
        <nav aria-label={t('nav.main')} className="flex flex-col gap-4 md:w-56 md:shrink-0">
          <ul className="flex flex-wrap gap-1 md:flex-col">
            {SECTIONS.map(([path, label]) => (
              <li key={path}>
                <NavLink
                  to={path}
                  end={path === '/'}
                  className="nx-button w-full justify-start"
                  data-variant="ghost"
                  data-size="md"
                >
                  <span className="nx-button__label">{t(label)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
          {usage.state.status === 'ready' ? (
            <div className="flex flex-col gap-1 text-sm">
              <Progress
                value={usage.state.data.bytesUsed}
                max={usage.state.data.quotaBytes}
                label={t('usage.label', {
                  used: bytes(usage.state.data.bytesUsed),
                  quota: bytes(usage.state.data.quotaBytes),
                })}
              />
              <span className="text-fg-muted">
                {t('usage.label', {
                  used: bytes(usage.state.data.bytesUsed),
                  quota: bytes(usage.state.data.quotaBytes),
                })}
              </span>
            </div>
          ) : null}
        </nav>
        <main id="content" ref={main} className="flex min-w-0 flex-1 flex-col gap-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
