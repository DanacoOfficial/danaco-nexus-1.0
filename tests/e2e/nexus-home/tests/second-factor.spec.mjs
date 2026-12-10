// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/nexus-home/tests/second-factor.spec.mjs
// Responsibility:   Implements second-factor.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import { createHmac } from "node:crypto";
import { test, expect, HASLO, nowyAdres, zalozKontoPrzezApi } from "./help.mjs";

const ALFABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function dekodujBase32(tekst) {
  let bity = "";
  for (const znak of tekst.replace(/\s/g, "").toUpperCase()) bity += ALFABET.indexOf(znak).toString(2).padStart(5, "0");
  const bajty = [];
  for (let i = 0; i + 8 <= bity.length; i += 8) bajty.push(parseInt(bity.slice(i, i + 8), 2));
  return Buffer.from(bajty);
}

// Kod TOTP (RFC 6238, SHA-1, 6 cyfr, krok 30 s) dla kroku przesuniętego względem bieżącego.
function kodTotp(sekret, przesuniecie = 0) {
  const krok = Math.floor(Date.now() / 30_000) + przesuniecie;
  const licznik = Buffer.alloc(8);
  licznik.writeBigUInt64BE(BigInt(krok));
  const skrot = createHmac("sha1", dekodujBase32(sekret)).update(licznik).digest();
  const odstep = skrot[skrot.length - 1] & 0x0f;
  const liczba = skrot.readUInt32BE(odstep) & 0x7fffffff;
  return String(liczba % 1_000_000).padStart(6, "0");
}

test.afterEach(async ({ bledy }) => {
  expect(bledy).toEqual([]);
});

async function zaloguj(page, email) {
  await page.goto("/login");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(HASLO);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
}

test("aplikacja uwierzytelniająca: włączenie, kody zapasowe i logowanie z drugim składnikiem", async ({ page, request, bledy }) => {
  const { email } = await zalozKontoPrzezApi(request, nowyAdres());
  await zaloguj(page, email);
  await expect(page).toHaveURL(/\/account$/);

  const sekcja = page.locator("#drugi-skladnik");
  await sekcja.getByRole("button", { name: "Włącz aplikację uwierzytelniającą" }).click();
  await sekcja.getByLabel("Hasło do konta").fill(HASLO);
  await sekcja.getByRole("button", { name: "Dalej" }).click();

  const sekret = await sekcja.locator(".panel-drugi-skladnik-klucz").innerText();
  await sekcja.getByLabel("Kod z aplikacji").fill(kodTotp(sekret));
  await sekcja.getByRole("button", { name: "Włącz", exact: true }).click();
  await expect(sekcja.getByRole("heading", { name: "Kody zapasowe" })).toBeVisible();
  await expect(sekcja.locator(".panel-drugi-skladnik-kody li")).toHaveCount(10);
  await sekcja.getByRole("button", { name: "Zapisałem kody" }).click();
  await expect(sekcja.getByText("Włączony")).toBeVisible();

  await page.getByRole("button", { name: "Wyloguj się" }).last().click();
  // Wylogowanie kończy się przejściem na stronę główną; nowa nawigacja przed jego końcem zostałaby przerwana.
  await expect(page).toHaveURL(/\/$/);
  await zaloguj(page, email);
  await expect(page.getByRole("heading", { name: "Potwierdź logowanie", level: 1 })).toBeVisible();
  await page.getByLabel("Kod", { exact: true }).fill("000000");
  await page.getByRole("button", { name: "Potwierdź" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Kod jest nieprawidłowy" })).toBeVisible();
  // Błędny kod zaplecze odrzuca odpowiedzią 401, którą przeglądarka zapisuje w konsoli; ten jeden wpis jest oczekiwany.
  bledy.splice(0, bledy.length, ...bledy.filter((wpis) => !wpis.includes("status of 401")));
  // Kod bieżącego kroku zużyło włączenie, więc logowanie używa kodu następnego kroku.
  await page.getByLabel("Kod", { exact: true }).fill(kodTotp(sekret, 1));
  await page.getByRole("button", { name: "Potwierdź" }).click();
  await expect(page).toHaveURL(/\/account$/);
});

test("wyłączone klucze dostępu nie pokazują przycisku logowania kluczem", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Zaloguj się", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Zaloguj się kluczem dostępu" })).toBeHidden();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
