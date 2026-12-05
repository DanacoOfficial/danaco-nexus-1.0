// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/app/manifest.ts
// Responsibility:   Implements manifest.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { MetadataRoute } from 'next';

/**
 * Icon files the brand assets provide in `public/icons` (mark "Wysyłka", palette "Głębia"): the manifest lists the
 * ones that exist. The colour of the frame is the first stop of the gradient of the mark.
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
    theme_color: '#0C7A7E',
    icons: available.map((icon) => ({
      src: `/icons/${icon.file}`,
      sizes: icon.sizes,
      type: 'image/png',
      purpose: icon.purpose,
    })),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
