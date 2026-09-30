import type { ReactNode } from 'react';
import { useI18n } from '../../i18n';

/** Centered card used by every signed-out page. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <main id="content" className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="nx-card flex w-full max-w-md flex-col gap-6">
        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="" width={40} height={40} />
          <span className="text-sm font-medium text-fg-muted">{t('app.name')}</span>
        </div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {children}
      </div>
    </main>
  );
}

/** Post-sign-in destination: only same-site relative paths (mirrors the API's safeNext). */
export function safeNext(next: string | null): string {
  return next && /^\/(?![/\\])/.test(next) && next.length <= 2048 ? next : '/';
}
