import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminApp } from '../components/admin-app';
import { COOKIES } from '../server/cookies';
import { localeFromLanguage } from '../i18n/messages';
import { runtime } from '../server/runtime';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { auth, homeAccountUrl } = runtime();
  const session = await auth.sessions.get((await cookies()).get(COOKIES.session)?.value);
  if (!session) redirect('/auth/login');
  const locale = localeFromLanguage((await headers()).get('accept-language'));
  return <AdminApp email={session.email} locale={locale} homeAccountUrl={homeAccountUrl} />;
}
