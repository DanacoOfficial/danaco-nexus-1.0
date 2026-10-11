import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LogoMark } from '@nexus-mail/design-system/web';
import type { Metadata } from 'next';
import { withBasePath } from '../base-path';

/**
 * The mark of the active brand direction, written to `public/brand/logo-mark.json` by `pnpm sync-brand`.
 * Null while no mark was generated: the pages then show no logo, as before any mark existed.
 */
export function readLogoMark(root = process.cwd()): LogoMark | null {
  const file = join(root, 'public', 'brand', 'logo-mark.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as LogoMark) : null;
}

/** Icon links for the files `pnpm sync-brand` placed in `public/icons`; a missing file is simply not linked. */
export function iconLinks(root = process.cwd()): Metadata['icons'] {
  const present = (file: string) => existsSync(join(root, 'public', 'icons', file));
  const light = present('favicon.svg');
  return {
    icon: [
      ...(light
        ? [{ url: withBasePath('/icons/favicon.svg'), type: 'image/svg+xml', media: '(prefers-color-scheme: light)' }]
        : []),
      ...(present('favicon-dark.svg')
        ? [
            {
              url: withBasePath('/icons/favicon-dark.svg'),
              type: 'image/svg+xml',
              media: '(prefers-color-scheme: dark)',
            },
          ]
        : []),
      ...(present('favicon.ico') ? [{ url: withBasePath('/icons/favicon.ico'), sizes: '48x48' }] : []),
    ],
    ...(present('apple-touch-icon.png') ? { apple: withBasePath('/icons/apple-touch-icon.png') } : {}),
  };
}
