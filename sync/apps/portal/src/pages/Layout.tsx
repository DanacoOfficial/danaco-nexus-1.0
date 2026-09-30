import { Avatar, Button } from '@nexus/react';
import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useI18n, type MessageKey } from '../i18n';
import { useMe, useSession } from '../session';

const SECTIONS: [string, MessageKey][] = [
  ['/', 'nav.overview'],
  ['/security', 'nav.security'],
  ['/sessions', 'nav.sessions'],
  ['/subscription', 'nav.subscription'],
  ['/privacy', 'nav.privacy'],
  ['/organizations', 'nav.organizations'],
  ['/activity', 'nav.activity'],
];

/** Signed-in shell: section navigation and the page; focus moves to the page title on navigation. */
export function Layout() {
  const { t } = useI18n();
  const me = useMe();
  const { signOut } = useSession();
  const location = useLocation();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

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
          <img src="/logo.svg" alt="" width={32} height={32} />
          <span className="font-semibold">{t('app.name')}</span>
        </div>
        <div className="flex items-center gap-3">
          <Avatar
            name={me.displayName}
            src={me.avatarFileId ? `/v1/avatars/${me.id}` : undefined}
            size="sm"
          />
          <span className="hidden text-sm sm:inline">{me.email}</span>
          <Button variant="ghost" size="sm" onClick={() => void signOut()}>
            {t('nav.signOut')}
          </Button>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 md:flex-row">
        <nav aria-label={t('nav.main')} className="md:w-56 md:shrink-0">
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
        </nav>
        <main id="content" ref={main} className="flex min-w-0 flex-1 flex-col gap-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
