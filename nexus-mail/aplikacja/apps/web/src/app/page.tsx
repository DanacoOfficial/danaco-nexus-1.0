import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { MailApp } from '../components/mail-app';
import { localeFromLanguage } from '../i18n/messages';
import { NoMailboxError, SessionExpiredError, SESSION_COOKIE } from '@nexus-mail/bff';
import { runtime } from '../server/runtime';

export const dynamic = 'force-dynamic';

const NO_MAILBOX = {
  pl: { title: 'Nie masz jeszcze skrzynki', action: 'Załóż skrzynkę' },
  en: { title: 'You have no mailbox yet', action: 'Create a mailbox' },
};

export default async function Home() {
  const { auth, mailTokens, assistantUrl, accountCenterUrl } = runtime();
  const sessionId = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await auth.sessions.get(sessionId);
  if (!session || !sessionId) redirect('/auth/login');
  const locale = localeFromLanguage((await headers()).get('accept-language'));
  let mailbox: string;
  try {
    ({ mailbox } = await auth.sessions.mailToken(sessionId, auth.oidc, mailTokens));
  } catch (error) {
    if (error instanceof SessionExpiredError) redirect('/auth/login');
    if (!(error instanceof NoMailboxError)) throw error;
    const text = NO_MAILBOX[locale];
    return (
      <main className="grid h-full place-items-center p-8">
        <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl bg-surface p-8 text-center shadow-lg">
          <h1 className="text-xl font-semibold">{text.title}</h1>
          <a href={accountCenterUrl} className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent">
            {text.action}
          </a>
        </div>
      </main>
    );
  }
  return <MailApp email={mailbox} name={session.name} locale={locale} assistant={assistantUrl !== null} />;
}
