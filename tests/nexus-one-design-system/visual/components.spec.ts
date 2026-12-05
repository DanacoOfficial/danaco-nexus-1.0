// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-one-design-system/visual/components.spec.ts
// Responsibility:   Implements components.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, test } from '@playwright/test';
import { gallery } from './fixture/gallery';

const themes = ['light', 'dark', 'amoled', 'midnight'] as const;

// Both implementations are compared against the same baseline image (project name is not
// part of the snapshot path), so Lit and React must render identically.
for (const theme of themes) {
  for (const section of Object.keys(gallery)) {
    test(`${section} — ${theme}`, async ({ page }, testInfo) => {
      const impl = testInfo.project.name;
      await page.goto(`/?impl=${impl}&theme=${theme}&section=${section}`);
      await page.locator('body[data-ready="true"]').waitFor();
      await expect(page).toHaveScreenshot(`${section}-${theme}.png`, { fullPage: true });
    });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
