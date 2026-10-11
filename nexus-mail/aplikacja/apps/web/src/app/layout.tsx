import { iconLinks } from '@nexus-mail/design-system/brand-server';
import { THEME_BOOT_SCRIPT } from '@nexus-mail/design-system/web';
import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { localeFromLanguage } from '../i18n/messages';
import './globals.css';

export const metadata: Metadata = {
  title: 'Nexus Mail',
  description: 'Poczta, kalendarz, zadania, kontakty i notatki ekosystemu Nexus.',
  icons: iconLinks(''),
  manifest: '/manifest.webmanifest',
  referrer: 'no-referrer',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F9FAFE' },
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
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
