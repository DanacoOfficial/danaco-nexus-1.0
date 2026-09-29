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
