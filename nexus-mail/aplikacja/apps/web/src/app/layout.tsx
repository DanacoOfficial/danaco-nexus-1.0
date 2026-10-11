import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { localeFromLanguage } from '../i18n/messages';
import './globals.css';

function iconLinks(): Metadata['icons'] {
  return {
    ...(present('favicon.svg') ? { icon: '/icons/favicon.svg' } : {}),
    ...(present('apple-touch-icon.png') ? { apple: '/icons/apple-touch-icon.png' } : {}),
  };
}
/** Links only to icon files that exist in `public/icons`, as the manifest does. */
const present = (file: string) => existsSync(join(process.cwd(), 'public', 'icons', file));
export const metadata: Metadata = {
  title: 'Nexus Mail',
  description: 'Poczta, kalendarz, zadania, kontakty i notatki ekosystemu Nexus.',
  icons: iconLinks(),
  manifest: '/manifest.webmanifest',
  referrer: 'no-referrer',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F9FAFE' },
    { media: '(prefers-color-scheme: dark)', color: '#0D0F17' },
  ],
};

/** The theme is chosen before paint from the stored preference, so there is no flash of the wrong theme. */
const THEME_SCRIPT = `try{var t=localStorage.getItem('nm-theme');if(t)document.documentElement.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark'}catch(e){}`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get('x-nonce') ?? undefined;
  // Browser language first; the webmail sets the chosen one once the settings are read.
  const lang = localeFromLanguage(requestHeaders.get('accept-language'));
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
