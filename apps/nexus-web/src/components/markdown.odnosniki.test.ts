// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/markdown.odnosniki.test.ts
// Responsibility:   Implements markdown.odnosniki.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";

import { renderMarkdown } from "./markdown";

describe("odnośniki w Markdown", () => {
  it("wewnętrzne zostają w tej samej karcie", () => {
    const html = renderMarkdown("[cennik](/portal/cennik) i [pytania](#pytania)", false);
    expect(html).toContain('href="/portal/cennik"');
    expect(html).not.toContain("_blank");
  });

  it("zewnętrzne i adresy „//” otwierają się w nowej karcie z rel", () => {
    for (const adres of ["https://example.com/", "//example.com/"]) {
      const html = renderMarkdown(`[strona](${adres})`, false);
      expect(html).toContain('target="_blank"');
      expect(html).toContain('rel="noopener noreferrer"');
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
