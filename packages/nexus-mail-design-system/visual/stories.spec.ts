// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/visual/stories.spec.ts
// Responsibility:   Implements stories.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const THEMES = ['light', 'dark', 'amoled', 'midnight'] as const;

interface IndexEntry {
  id: string;
  type: string;
  title: string;
  name: string;
}

function loadStories(): IndexEntry[] {
  const index = JSON.parse(
    readFileSync(join(import.meta.dirname, '..', 'storybook-static', 'index.json'), 'utf8'),
  ) as {
    entries: Record<string, IndexEntry>;
  };
  return Object.values(index.entries).filter((entry) => entry.type === 'story');
}

for (const story of loadStories()) {
  for (const theme of THEMES) {
    test(`${story.title} / ${story.name} / ${theme}`, async ({ page }) => {
      await page.goto(`/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`);
      await page.locator('#storybook-root > *, #storybook-root').first().waitFor({ state: 'attached' });
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await expect(page.locator('#storybook-root')).toHaveScreenshot(`${story.id}--${theme}.png`);
    });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
