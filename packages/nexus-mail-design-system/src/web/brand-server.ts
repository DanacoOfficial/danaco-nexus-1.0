// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/brand-server.ts
// Responsibility:   Implements brand-server.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/*
 * Server side of the brand files that `packages/nexus-mail-brand/scripts/sync-web.mjs` copies into an application.
 * Import it only from server code (`@nexus-mail/design-system/brand-server`); it reads the file system.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LogoMark } from './logo.js';

/**
 * The mark of the active brand direction (`public/brand/logo-mark.json`). Null while no mark was
 * generated: the pages then show no logo, as before any mark existed. A damaged file is an error.
 */
export function readLogoMark(root = process.cwd()): LogoMark | null {
  const file = join(root, 'public', 'brand', 'logo-mark.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as LogoMark) : null;
}

export interface IconLink {
  url: string;
  type?: string;
  media?: string;
  sizes?: string;
}

export interface IconLinks {
  icon: IconLink[];
  apple?: string;
}

/**
 * Icon links for the files the synchronization placed in `public/icons`; a missing file is not linked.
 * `basePath` is the application's base path, because Next.js does not prefix icon links.
 */
export function iconLinks(basePath: string, root = process.cwd()): IconLinks {
  const present = (file: string) => existsSync(join(root, 'public', 'icons', file));
  const url = (file: string) => `${basePath}/icons/${file}`;
  return {
    icon: [
      ...(present('favicon.svg')
        ? [{ url: url('favicon.svg'), type: 'image/svg+xml', media: '(prefers-color-scheme: light)' }]
        : []),
      ...(present('favicon-dark.svg')
        ? [{ url: url('favicon-dark.svg'), type: 'image/svg+xml', media: '(prefers-color-scheme: dark)' }]
        : []),
      ...(present('favicon.ico') ? [{ url: url('favicon.ico'), sizes: '48x48' }] : []),
    ],
    ...(present('apple-touch-icon.png') ? { apple: url('apple-touch-icon.png') } : {}),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
