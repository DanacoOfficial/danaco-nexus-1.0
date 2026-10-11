import { THEME_BOOT_SCRIPT } from '@nexus-mail/design-system/web';
import { localeFromAcceptLanguage } from '@nexus-mail/i18n';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { iconLinks } from '../server/brand';
import './globals.css';

export const metadata: Metadata = {
  title: 'Nexus Mail — administracja',
  description: 'Panel administratora Nexus Mail.',
  icons: iconLinks(),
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
