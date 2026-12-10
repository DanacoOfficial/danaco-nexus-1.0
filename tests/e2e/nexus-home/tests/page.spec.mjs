// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/nexus-home/tests/page.spec.mjs
// Responsibility:   Implements page.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import { test, expect } from "./help.mjs";

test.afterEach(async ({ bledy }) => {
  expect(bledy).toEqual([]);
});

test("strona główna pokazuje cennik z katalogu planów, netto i brutto, bez dawnych planów", async ({ page }) => {
  await page.goto("/");
  const plany = page.locator("#plany [data-cennik-lista] > li");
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
  await expect(premium.locator(".cennik-brutto")).toContainText("109,47");
  await page.locator("#plany").getByText("Rocznie").click();
  await expect(premium.locator(".cennik-cena")).toContainText("979,00");
  await expect(page.locator("#plany").getByText("Asystent Nexus jest w planach Personal Premium, Professional i Ultra AI.")).toBeVisible();
  const tresc = await page.locator("main").innerText();
  for (const dawne of ["Osobisty", "Grupa", "7 dni", "Wypróbuj bez konta"]) {
    expect(tresc).not.toContain(dawne);
  }
});

test("pytanie o wejście bez konta odsyła do założenia konta", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Czy mogę sprawdzić Nexusa bez zakładania konta?").click();
  await expect(page.getByText("Konta próbnego ani wejścia dla gościa nie ma")).toBeVisible();
});

test("karta poczty podaje limity z cennika, a Nexus Mail jest w przygotowaniu", async ({ page }) => {
  await page.goto("/");
  const poczta = page.locator("#nexus-mail");
  await expect(poczta.getByText("W przygotowaniu").first()).toBeVisible();
  // Limity adresów z cennika pokazuje strona produktu Nexus Mail, a nie karta na stronie głównej.
  await poczta.getByRole("link", { name: "Poznaj Nexus Mail" }).click();
  await expect(page).toHaveURL(/\/nexus-mail$/);
  await expect(page.locator("[data-stan-wejscia]")).toHaveText("W przygotowaniu");
  await expect(page.locator("[data-poczta-skrzynki]")).toHaveText("Jeden adres @nexus.mail.pl na konto, w każdym planie.");
});

test("karta poczty na stronie głównej pokazuje „Dostępna”, gdy etap podaje wejście Nexus Mail", async ({ page }) => {
  // Konfigurację etapu (`DANACO_NEXUS_1_HOME_APPS_INPUTS`) zastępuje odpowiedź wykazu aplikacji.
  await page.route("**/api/account/apps", (trasa) =>
    trasa.fulfill({ json: [{ kod: "nexus-mail", nazwa: "Nexus Mail", dostepna: true, adres: "https://poczta.example.pl/" }] }),
  );
  await page.goto("/");
  const stan = page.locator("#nexus-mail [data-nexus-mail-stan]");
  await expect(stan).toHaveText("Dostępna");
  await expect(stan).toHaveClass(/stan--dostepny/);
});

test("formularz kontaktowy przyjmuje wiadomość i pokazuje potwierdzenie", async ({ page }) => {
  await page.goto("/contact");
  const formularz = page.locator("#kontakt-formularz");
  await formularz.getByRole("button", { name: "Wyślij wiadomość" }).click();
  await expect(formularz.getByText("Wpisz adres e-mail.")).toBeVisible();
  await formularz.getByLabel("Adres e-mail").fill("ola@example.com");
  await formularz.getByLabel("Temat").fill("Pytanie o plan");
  await formularz.getByLabel("Wiadomość").fill("Dzień dobry, mam pytanie o plan Professional.");
  await formularz.getByRole("button", { name: "Wyślij wiadomość" }).click();
  await expect(formularz.getByText("Dziękujemy, wiadomość dotarła.")).toBeVisible();
  await expect(formularz.getByLabel("Temat")).toHaveValue("");
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
