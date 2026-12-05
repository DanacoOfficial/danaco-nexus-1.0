// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/app/layout.tsx
// Responsibility:   Implements layout.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { iconLinks } from '@nexus-mail/design-system/brand-server';
import { THEME_BOOT_SCRIPT } from '@nexus-mail/design-system/web';
import { localeFromAcceptLanguage } from '@nexus-mail/i18n';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { BASE_PATH } from '../base-path';
import './globals.css';

export const metadata: Metadata = {
  title: 'Nexus Mail — administracja',
  description: 'Panel administratora Nexus Mail.',
  icons: iconLinks(BASE_PATH),
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get('x-nonce') ?? undefined;
  return (
    <html lang={localeFromAcceptLanguage(requestHeaders.get('accept-language'))} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
