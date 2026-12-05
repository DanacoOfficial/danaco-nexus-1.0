// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/theme-boot-script.test.tsx
// Responsibility:   Implements theme-boot-script.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment node
import { THEME_BOOT_SCRIPT } from '@nexus-mail/design-system/web';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ThemeBootScript } from './theme-boot-script';

describe('ThemeBootScript', () => {
  it('writes the script that sets the theme into the page, with the nonce of the page', () => {
    const html = renderToStaticMarkup(<ThemeBootScript nonce="abc123" />);
    expect(html).toContain('nonce="abc123"');
    expect(html).toContain(THEME_BOOT_SCRIPT.slice(0, 40));
  });

  it('works without a nonce', () => {
    expect(renderToStaticMarkup(<ThemeBootScript />)).toContain('<script');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
