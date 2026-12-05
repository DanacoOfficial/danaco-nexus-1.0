// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-one-design-system/visual/accessibility.spec.ts
// Responsibility:   Implements accessibility.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { gallery } from './fixture/gallery';

// axe-core on every component section in every theme; serious and critical violations fail.
for (const theme of ['light', 'dark', 'amoled', 'midnight']) {
  for (const section of Object.keys(gallery)) {
    test(`axe: ${section} — ${theme}`, async ({ page }, testInfo) => {
      await page.goto(`/?impl=${testInfo.project.name}&theme=${theme}&section=${section}`);
      await page.locator('body[data-ready="true"]').waitFor();
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const blocking = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      expect(
        blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([]);
    });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
