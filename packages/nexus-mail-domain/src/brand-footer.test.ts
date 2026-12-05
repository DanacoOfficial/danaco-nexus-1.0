// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/brand-footer.test.ts
// Responsibility:   Implements brand-footer.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { brandFooterHtml } from './brand-footer.js';

describe('brandFooterHtml', () => {
  it('puts the mark at 52 px above the line of text', () => {
    const html = brandFooterHtml('data:image/png;base64,AAAA', 'Wysłano z Nexus Mail');
    expect(html).toBe(
      '<p><img src="data:image/png;base64,AAAA" alt="Nexus Mail" width="52" height="52"><br>Wysłano z Nexus Mail</p>',
    );
  });

  it('escapes the text and the address of the image', () => {
    const html = brandFooterHtml('x"><script>', '<b>&');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&#60;b&#62;&#38;');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
