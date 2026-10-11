import { readLogoMark } from '@nexus-mail/design-system/brand-server';
import { Logo } from '@nexus-mail/design-system/web';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { MailApp } from '../components/mail-app';
import { localeFromLanguage } from '../i18n/messages';
import { NoMailboxError, SessionExpiredError, SESSION_COOKIE } from '@nexus-mail/bff';
import { runtime } from '../server/runtime';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { auth, mailTokens, assistantUrl, accountCenterUrl, mailPublicHost } = runtime();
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
    // First visit of a Nexus Home account: it picks its address in the settings, like a new mail account.
    redirect(accountCenterUrl);
  }
  const mark = readLogoMark();
  return (
    <MailApp
      email={mailbox}
      name={session.name}
      locale={locale}
      assistant={assistantUrl !== null}
      settingsUrl={accountCenterUrl}
      {...(mark ? { logo: <Logo mark={mark} variant="horizontal" height={28} /> } : {})}
      {...(mailPublicHost ? { connectHost: mailPublicHost } : {})}
    />
  );
}
