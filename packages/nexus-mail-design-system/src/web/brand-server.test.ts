// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/brand-server.test.ts
// Responsibility:   Implements brand-server.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { iconLinks, readLogoMark } from './brand-server.js';

function application(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'nm-brand-'));
  onTestFinished(() => {
    rmSync(root, { recursive: true, force: true });
  });
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(root, 'public', name.split('/').slice(0, -1).join('/')), { recursive: true });
    writeFileSync(join(root, 'public', name), content);
  }
  return root;
}

describe('brand files of an application', () => {
  it('shows no logo and links no icons while nothing was generated', () => {
    const root = application({});
    expect(readLogoMark(root)).toBeNull();
    expect(iconLinks('/ustawienia', root)).toEqual({ icon: [] });
  });

  it('reads the mark and links the icons that exist, under the base path', () => {
    const mark = { name: 'Nexus Mail', signet: { viewBox: '0 0 1 1', light: '', dark: '' } };
    const root = application({
      'brand/logo-mark.json': JSON.stringify(mark),
      'icons/favicon.svg': '<svg/>',
      'icons/favicon-dark.svg': '<svg/>',
      'icons/favicon.ico': 'x',
      'icons/apple-touch-icon.png': 'x',
    });
    expect(readLogoMark(root)).toEqual(mark);
    expect(iconLinks('/admin', root)).toEqual({
      icon: [
        { url: '/admin/icons/favicon.svg', type: 'image/svg+xml', media: '(prefers-color-scheme: light)' },
        {
          url: '/admin/icons/favicon-dark.svg',
          type: 'image/svg+xml',
          media: '(prefers-color-scheme: dark)',
        },
        { url: '/admin/icons/favicon.ico', sizes: '48x48' },
      ],
      apple: '/admin/icons/apple-touch-icon.png',
    });
  });

  it('refuses a damaged mark instead of hiding it', () => {
    expect(() => readLogoMark(application({ 'brand/logo-mark.json': '{' }))).toThrow();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
