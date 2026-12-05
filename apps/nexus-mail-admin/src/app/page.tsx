// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/app/page.tsx
// Responsibility:   Implements page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readLogoMark } from '@nexus-mail/design-system/brand-server';
import { Logo } from '@nexus-mail/design-system/web';
import { localeFromAcceptLanguage } from '@nexus-mail/i18n';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminApp } from '../components/admin-app';
import { COOKIES } from '../server/cookies';
import { runtime } from '../server/runtime';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { auth, homeAccountUrl } = runtime();
  const session = await auth.sessions.get((await cookies()).get(COOKIES.session)?.value);
  if (!session) redirect('/auth/login');
  const locale = localeFromAcceptLanguage((await headers()).get('accept-language'));
  const mark = readLogoMark();
  return (
    <AdminApp
      email={session.email}
      locale={locale}
      homeAccountUrl={homeAccountUrl}
      {...(mark ? { logo: <Logo mark={mark} variant="horizontal" height={32} /> } : {})}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
