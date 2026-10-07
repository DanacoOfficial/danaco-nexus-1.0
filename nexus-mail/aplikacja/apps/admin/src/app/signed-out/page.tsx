import { headers } from 'next/headers';
import { localeFromLanguage } from '../../i18n/messages';
import { withBasePath } from '../../base-path';

export const dynamic = 'force-dynamic';

const TEXT = {
  pl: { title: 'Nie udało się zalogować', retry: 'Zaloguj ponownie' },
  en: { title: 'Sign-in failed', retry: 'Sign in again' },
};

export default async function SignedOut({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const text = TEXT[localeFromLanguage((await headers()).get('accept-language'))];
  const { reason } = await searchParams;
  return (
    <main className="grid h-full place-items-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl bg-surface p-8 text-center shadow-lg">
        <h1 className="text-xl font-semibold">{text.title}</h1>
        {reason ? <p className="text-muted">{reason}</p> : null}
        <a
          href={withBasePath('/auth/login')}
          className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent"
        >
          {text.retry}
        </a>
      </div>
    </main>
  );
}
