import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { MailApp } from '../components/mail-app';
import { localeFromLanguage } from '../i18n/messages';
import { SESSION_COOKIE } from '@nexus-mail/bff';
import { runtime } from '../server/runtime';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { auth, assistantUrl } = runtime();
  const session = await auth.sessions.get((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect('/auth/login');
  const locale = localeFromLanguage((await headers()).get('accept-language'));
  return (
    <MailApp email={session.email} name={session.name} locale={locale} assistant={assistantUrl !== null} />
  );
}
