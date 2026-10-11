import { Logo } from '@nexus-mail/design-system/web';
import { localeFromAcceptLanguage } from '@nexus-mail/i18n';
import { headers } from 'next/headers';
import { withBasePath } from '../../base-path';
import { messages } from '../../i18n/messages';
import { signInFailureText } from '../../lib/sign-in-failure';
import { readLogoMark } from '../../server/brand';

export const dynamic = 'force-dynamic';

export default async function SignedOut({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const t = messages(localeFromAcceptLanguage((await headers()).get('accept-language')));
  const { reason } = await searchParams;
  const mark = readLogoMark();
  return (
    <main className="grid h-full place-items-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl bg-surface p-8 text-center shadow-lg">
        {mark ? <Logo mark={mark} variant="horizontal" height={40} /> : null}
        <h1 className="text-xl font-semibold">{t.signInFailedTitle}</h1>
        <p className="text-muted">{signInFailureText(t, reason)}</p>
        <a
          href={withBasePath('/auth/login')}
          className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent"
        >
          {t.signInRetry}
        </a>
      </div>
    </main>
  );
}
