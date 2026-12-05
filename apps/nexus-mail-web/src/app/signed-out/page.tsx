// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/app/signed-out/page.tsx
// Responsibility:   Implements page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readLogoMark } from '@nexus-mail/design-system/brand-server';
import { headers } from 'next/headers';
import { Logo } from '../../components/brand-logo';
import { localeFromLanguage } from '../../i18n/messages';

export const dynamic = 'force-dynamic';

const TEXT = {
  pl: { title: 'Nie udało się zalogować', retry: 'Zaloguj ponownie' },
  en: { title: 'Sign-in failed', retry: 'Sign in again' },
};

export default async function SignedOut({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const text = TEXT[localeFromLanguage((await headers()).get('accept-language'))];
  const { reason } = await searchParams;
  const mark = readLogoMark();
  return (
    <main className="grid h-full place-items-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl bg-surface p-8 text-center shadow-lg">
        {mark ? <Logo mark={mark} variant="horizontal" height={48} label="" /> : null}
        <h1 className="text-xl font-semibold">{text.title}</h1>
        {reason ? <p className="text-muted">{reason}</p> : null}
        <a href="/auth/login" className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent">
          {text.retry}
        </a>
      </div>
    </main>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
