// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/app/page.tsx
// Responsibility:   Implements page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readLogoMark } from '@nexus-mail/design-system/brand-server';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { MailboxPending, Welcome } from './welcome';
import { Logo } from '../components/brand-logo';
import { MailApp } from '../components/mail-app';
import { localeFromLanguage } from '../i18n/messages';
import { NoMailboxError, SessionExpiredError, SESSION_COOKIE } from '@nexus-mail/bff';
import { runtime } from '../server/runtime';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { auth, mailTokens, assistantUrl, accountCenterUrl, mailPublicHost } = runtime();
  const logoMark = readLogoMark();
  const sessionId = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await auth.sessions.get(sessionId);
  const locale = localeFromLanguage((await headers()).get('accept-language'));
  // Not signed in: sign in with the Nexus account, or create one (registration at Nexus Home).
  if (!session || !sessionId) return <Welcome locale={locale} {...(logoMark ? { mark: logoMark } : {})} />;
  let mailbox: string;
  try {
    ({ mailbox } = await auth.sessions.mailToken(sessionId, auth.oidc, mailTokens));
  } catch (error) {
    if (error instanceof SessionExpiredError) redirect('/auth/login');
    if (!(error instanceof NoMailboxError)) throw error;
    // The mailbox is made together with the account (decisions 33 and 34); nothing is created here, the person waits.
    return <MailboxPending locale={locale} {...(logoMark ? { mark: logoMark } : {})} />;
  }
  const mark = logoMark;
  return (
    <MailApp
      email={mailbox}
      name={session.name}
      locale={locale}
      assistant={assistantUrl !== null}
      settingsUrl={accountCenterUrl}
      {...(mark
        ? {
            logo: <Logo mark={mark} variant="horizontal" height={32} />,
            compactLogo: <Logo mark={mark} variant="signet" height={32} />,
          }
        : {})}
      {...(mailPublicHost ? { connectHost: mailPublicHost } : {})}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
