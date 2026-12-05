// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/app/layout.tsx
// Responsibility:   Implements layout.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { iconLinks } from '@nexus-mail/design-system/brand-server';
import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { ThemeBootScript } from '../components/theme-boot-script';
import { localeFromLanguage } from '../i18n/messages';
import './globals.css';

/** First gradient stop of the mark "Głębia": the colour of the browser frame and of the pinned-tab icon (`web/head.html` of the brand set). */
const BRAND_COLOR = '#0C7A7E';
const DESCRIPTION = 'Poczta, kalendarz, zadania, kontakty i notatki ekosystemu Nexus.';

/** Files the brand synchronization (`pnpm sync-brand`) places in `public`; a missing file is not linked. */
const present = (path: string) => existsSync(join(process.cwd(), 'public', path));

const publicUrl = process.env['PUBLIC_URL'];

export const metadata: Metadata = {
  title: 'Nexus Mail',
  description: DESCRIPTION,
  ...(publicUrl ? { metadataBase: new URL(publicUrl) } : {}),
  icons: {
    ...iconLinks(''),
    ...(present('icons/safari-pinned-tab.svg')
      ? { other: [{ rel: 'mask-icon', url: '/icons/safari-pinned-tab.svg', color: BRAND_COLOR }] }
      : {}),
  },
  manifest: '/manifest.webmanifest',
  referrer: 'no-referrer',
  ...(present('brand/og-image.png')
    ? {
        openGraph: {
          type: 'website',
          siteName: 'Nexus Mail',
          title: 'Nexus Mail',
          description: DESCRIPTION,
          images: [{ url: '/brand/og-image.png', width: 1200, height: 630, alt: 'Nexus Mail' }],
        },
        twitter: { card: 'summary_large_image', title: 'Nexus Mail', description: DESCRIPTION, images: ['/brand/og-image.png'] },
      }
    : {}),
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: BRAND_COLOR },
    { media: '(prefers-color-scheme: dark)', color: '#0D0F17' },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get('x-nonce') ?? undefined;
  // Browser language first; the webmail sets the chosen one once the settings are read.
  const lang = localeFromLanguage(requestHeaders.get('accept-language'));
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <ThemeBootScript nonce={nonce} />
      </head>
      <body>{children}</body>
    </html>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
