// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/nexus-home/tests/mail.spec.mjs
// Responsibility:   Implements mail.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { test, expect, HASLO, nowyAdres, zalozKontoPrzezApi, odsylaczZPoczty } from "./help.mjs";

const NOWE_HASLO = "nowe-haslo-e2e-2026-xyz";

test.afterEach(async ({ bledy }, info) => {
  if (info.title.includes("[bez kontroli konsoli]")) return;
  expect(bledy).toEqual([]);
});

test("odzyskanie hasła odsyłaczem z wiadomości", async ({ page }) => {
  const { email } = await zalozKontoPrzezApi(page.request);
  await page.context().clearCookies();

  await page.goto("/login");
  await page.getByRole("link", { name: "Nie pamiętasz hasła?" }).click();
  await expect(page).toHaveURL(/\/odzyskaj-haslo$/);
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByRole("button", { name: "Wyślij odsyłacz" }).click();
  await expect(page.getByText("Jeśli konto o tym adresie istnieje")).toBeVisible();

  const { odsylacz } = await odsylaczZPoczty(page.request, email, "Ustaw nowe hasło");
  expect(odsylacz).toContain("/new-password#token=");
  await page.goto(odsylacz);
  await expect(page).toHaveURL(/\/nowe-haslo$/);
  await page.getByLabel("Nowe hasło", { exact: true }).fill(NOWE_HASLO);
  await page.getByRole("button", { name: "Ustaw hasło" }).click();
  await expect(page.getByRole("heading", { name: "Hasło zostało zmienione" })).toBeVisible();
  await odsylaczZPoczty(page.request, email, "Hasło do Twojego konta zostało zmienione");

  await page.getByRole("link", { name: "Zaloguj się" }).last().click();
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(NOWE_HASLO);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/konto$/);
});

// Ponowne użycie odsyłacza kończy się odpowiedzią 422, którą przeglądarka zapisuje w konsoli.
test("potwierdzenie adresu odsyłaczem z wiadomości po rejestracji [bez kontroli konsoli]", async ({ page }) => {
  const { email } = await zalozKontoPrzezApi(page.request);
  await page.goto("/account");
  await expect(page.getByText("Adres niepotwierdzony.")).toBeVisible();

  const { odsylacz } = await odsylaczZPoczty(page.request, email, "Potwierdź adres");
  await page.goto(odsylacz);
  await expect(page.getByRole("heading", { name: "Adres potwierdzony" })).toBeVisible();
  await expect(page.getByText(`Adres ${email} należy do Twojego konta.`)).toBeVisible();

  // Ta sama strona z innym fragmentem to nawigacja bez przeładowania — najpierw inna strona.
  await page.goto("/");
  await page.goto(odsylacz);
  await expect(page.getByRole("heading", { name: "Nie udało się potwierdzić adresu" })).toBeVisible();
  await page.goto("/account");
  await expect(page.getByLabel("Adres e-mail", { exact: true })).toHaveValue(email);
  await expect(page.getByText("Adres niepotwierdzony.")).toBeHidden();
});

test("nowy odsyłacz potwierdzający i usunięcie konta w panelu", async ({ page }) => {
  const email = nowyAdres();
  await zalozKontoPrzezApi(page.request, email);
  await page.goto("/account");
  await page.getByRole("button", { name: "Wyślij odsyłacz potwierdzający" }).click();
  await expect(page.getByText(`Wysłaliśmy odsyłacz na adres ${email}.`)).toBeVisible();

  const usuniecie = page.locator("#usuniecie-formularz");
  await usuniecie.getByLabel("Hasło", { exact: true }).fill(HASLO);
  await usuniecie.getByLabel("Wpisz słowo USUWAM").fill("usun");
  await usuniecie.getByRole("button", { name: "Usuń konto" }).click();
  await expect(usuniecie.getByText("Wpisz dokładnie słowo USUWAM.")).toBeVisible();
  await usuniecie.getByLabel("Wpisz słowo USUWAM").fill("USUWAM");
  await usuniecie.getByRole("button", { name: "Usuń konto" }).click();
  await expect(page).toHaveURL(/\/$/);

  const { tresc } = await odsylaczZPoczty(page.request, email, "zostało usunięte");
  expect(tresc.Text).toContain(`Konto ${email} usunięto`);
  const logowanie = await page.request.post("/api/konto/logowanie", {
    data: { email, password: HASLO },
    headers: { "X-Nexus-Request": "1" },
  });
  expect(logowanie.status()).toBe(401);
});

test("strona nowego hasła bez tokenu prowadzi do nowego odsyłacza", async ({ page }) => {
  await page.goto("/new-password");
  await expect(page.getByRole("heading", { name: "Odsyłacz jest niepełny" })).toBeVisible();
  await page.getByRole("link", { name: "Poproś o nowy odsyłacz" }).click();
  await expect(page).toHaveURL(/\/odzyskaj-haslo$/);
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
