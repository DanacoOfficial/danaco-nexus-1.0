// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/app/signed-out/page.tsx
// Responsibility:   Implements page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readLogoMark } from '@nexus-mail/design-system/brand-server';
import { homeRegistrationUrl, Logo, SignInFailure } from '@nexus-mail/design-system/web';
import { localeFromAcceptLanguage, signInFailureText } from '@nexus-mail/i18n';
import { headers } from 'next/headers';
import { withBasePath } from '../../base-path';
import { messages } from '../../i18n/messages';
import { centerConfig } from '../../server/config';

export const dynamic = 'force-dynamic';

export default async function SignedOut({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const t = messages(localeFromAcceptLanguage((await headers()).get('accept-language')));
  const { reason } = await searchParams;
  const mark = readLogoMark();
  return (
    <SignInFailure
      logo={mark ? <Logo mark={mark} variant="horizontal" height={40} /> : null}
      title={t.signInFailedTitle}
      message={signInFailureText(t, reason)}
      retry={{ label: t.signInRetry, href: withBasePath('/auth/login') }}
      registration={{
        text: t.signedOutRegister,
        linkLabel: t.registerAccount,
        href: homeRegistrationUrl(centerConfig().HOME_ACCOUNT_URL),
      }}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
