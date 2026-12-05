// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/nexus-home/tests/plans.spec.mjs
// Responsibility:   Implements plans.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { test, expect, zalozKontoPrzezApi } from "./help.mjs";

test.afterEach(async ({ bledy }, info) => {
  if (info.title.includes("[bez kontroli konsoli]")) return;
  expect(bledy).toEqual([]);
});

// Rejestracja przez API zostawia w kontekście przeglądarki ciasteczko sesji.
async function zaloguj(page) {
  await zalozKontoPrzezApi(page.request);
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Twoje konto", level: 1 })).toBeVisible();
}

test("panel konta prowadzi do strony planu i płatności", async ({ page }) => {
  await zaloguj(page);
  await page.getByRole("link", { name: "Plan i płatności" }).click();
  await expect(page).toHaveURL(/\/konto\/plany$/);
  await expect(page.getByRole("heading", { name: "Plan i płatności", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Twój plan", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Wykorzystanie dostępu", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Faktury", level: 2 })).toBeVisible();
  await expect(page.getByText("Wczytuję plan…")).toBeHidden();
});

test("odsyłacz /account#plan przechodzi na stronę planu", async ({ page }) => {
  await zalozKontoPrzezApi(page.request);
  await page.goto("/account#plan");
  await expect(page).toHaveURL(/\/konto\/plany$/);
  await expect(page.getByRole("heading", { name: "Plan i płatności", level: 1 })).toBeVisible();
});

test("strona planu bez logowania kieruje na logowanie z adresem powrotu [bez kontroli konsoli]", async ({ page }) => {
  await page.goto("/account/plans");
  await expect(page).toHaveURL(/\/zaloguj\?next=%2Fkonto%2Fplany$/);
});

test("strona planu pokazuje plany z cennika: kwoty netto i asystenta", async ({ page }) => {
  await zaloguj(page);
  await page.goto("/account/plans");
  await expect(page.getByText("Wczytuję plan…")).toBeHidden();
  const plany = page.locator("[data-cennik-lista] > li");
  await expect(plany).toHaveCount(5);
  await expect(plany.locator("h3")).toHaveText([
    "Nexus Free",
    "Personal Standard",
    "Personal Premium",
    "Professional",
    "Ultra AI",
  ]);
  const premium = plany.nth(2);
  await expect(premium.locator(".cennik-cena")).toContainText("89,00");
  await expect(premium.locator(".cennik-cena")).not.toContainText("109,47");
  await expect(premium.locator(".cennik-brutto")).toContainText("109,47");
  await expect(premium.locator(".cennik-brutto")).toContainText("VAT 23%");
  await expect(plany.first().getByText("Obecny plan")).toBeVisible();
  await expect(page.getByText(/nie obejmuje asystenta Nexus.*Personal Premium, Professional i Ultra AI/)).toBeVisible();
  await page.getByText("Rocznie").click();
  await expect(premium.locator(".cennik-cena")).toContainText("979,00");
  await expect(page.getByRole("heading", { name: "Grupa", level: 2 })).toHaveCount(0);
});

test("strona planu zbiera zgody przed zakupem i pokazuje komunikat bez nich", async ({ page }) => {
  await zaloguj(page);
  await page.goto("/account/plans");
  await expect(page.getByText("Wczytuję plan…")).toBeHidden();
  const zgody = page.locator("#zgody");
  await expect(zgody.getByRole("heading", { name: "Zgody przy zakupie", level: 2 })).toBeVisible();
  await expect(zgody.getByRole("checkbox")).toHaveCount(2);
  await expect(zgody.getByRole("checkbox").first()).not.toBeChecked();
  await expect(zgody.getByText("Żądam rozpoczęcia świadczenia usługi przed upływem terminu na odstąpienie od umowy")).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
