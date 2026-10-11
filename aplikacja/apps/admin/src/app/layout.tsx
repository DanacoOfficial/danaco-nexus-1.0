import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { localeFromLanguage } from '../i18n/messages';
import './globals.css';

export const metadata: Metadata = {
  title: 'Nexus Mail — administracja',
  description: 'Panel administratora Nexus Mail.',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

const THEME_SCRIPT = `try{var t=localStorage.getItem('nm-theme');if(t)document.documentElement.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark'}catch(e){}`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get('x-nonce') ?? undefined;
  return (
    <html lang={localeFromLanguage(requestHeaders.get('accept-language'))} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
