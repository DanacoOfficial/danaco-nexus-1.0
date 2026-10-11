import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { MetadataRoute } from 'next';

/**
 * Icon files the brand assets provide in `public/icons`: the manifest lists the ones that exist, so
 * the app becomes installable as soon as the owner-approved mark is built into them.
 */
const ICONS = [
  { file: 'icon-192.png', sizes: '192x192', purpose: 'any' },
  { file: 'icon-512.png', sizes: '512x512', purpose: 'any' },
  { file: 'icon-maskable-512.png', sizes: '512x512', purpose: 'maskable' },
] as const;

export default function manifest(): MetadataRoute.Manifest {
  const available = ICONS.filter((icon) => existsSync(join(process.cwd(), 'public', 'icons', icon.file)));
  return {
    name: 'Nexus Mail',
    short_name: 'Nexus Mail',
    description: 'Poczta, kalendarz, zadania, kontakty i notatki ekosystemu Nexus.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F9FAFE',
    theme_color: '#F9FAFE',
    icons: available.map((icon) => ({
      src: `/icons/${icon.file}`,
      sizes: icon.sizes,
      type: 'image/png',
      purpose: icon.purpose,
    })),
  };
}
