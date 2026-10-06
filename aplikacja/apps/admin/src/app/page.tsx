import { SESSION_COOKIE } from '@nexus-mail/bff';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminApp } from '../components/admin-app';
import { localeFromLanguage } from '../i18n/messages';
import { runtime } from '../server/runtime';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const session = await runtime().auth.sessions.get((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect('/auth/login');
  const locale = localeFromLanguage((await headers()).get('accept-language'));
  return <AdminApp email={session.email} locale={locale} />;
}
