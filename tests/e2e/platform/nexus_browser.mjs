// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/platform/nexus_browser.mjs
// Responsibility:   Implements nexus_browser.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// Nexus w przeglądarce: logowanie kontem Nexus Home, sesja aplikacji, wylogowanie z aplikacji i z Home.
// Użycie: node nexus_browser.mjs <adres Nexusa>; dane: E2E_EMAIL, E2E_HASLO, opcjonalnie
// E2E_BASIC_UZYTKOWNIK i E2E_BASIC_HASLO (hasło stagingu). Każdy krok to wiersz „OK …”
// albo „BŁĄD …” na standardowym wyjściu; kod 0 — wszystkie kroki zielone.
import { createRequire } from "node:module";

// Playwright z katalogu programów serwera: testy nie mają własnego node_modules w repozytorium.
const require = createRequire(
  `${process.env.E2E_PLAYWRIGHT_MODULY || `${process.env.DANACO_NEXUS_1_PROGRAMS_DIR}/code/node/lib/node_modules`}/`,
);
const { chromium } = require("playwright");

const LIMIT_MS = 30_000;
const [adres] = process.argv.slice(2);
const { E2E_EMAIL: email, E2E_HASLO: haslo } = process.env;
const { E2E_BASIC_UZYTKOWNIK: basicUzytkownik, E2E_BASIC_HASLO: basicHaslo } = process.env;
if (!adres || !email || !haslo) {
  console.error("Brak adresu Nexusa albo danych konta testowego.");
  process.exit(2);
}
const nexus = new URL(adres).origin;
const bezZapytania = (wartosc) => {
  const url = new URL(wartosc);
  return url.origin + url.pathname;
};

let bledy = 0;
const krok = (ok, opis) => {
  console.log(`${ok ? "OK" : "BŁĄD"} ${opis}`);
  if (!ok) bledy += 1;
  return ok;
};

const pobierz = (strona, sciezka, opcje = {}) =>
  strona.evaluate(
    async ([cel, init]) => {
      const odpowiedz = await fetch(cel, { credentials: "include", ...init });
      return { status: odpowiedz.status, tresc: await odpowiedz.text() };
    },
    [nexus + sciezka, opcje],
  );

const przegladarka = await chromium.launch();
const kontekst = await przegladarka.newContext({
  locale: "pl-PL",
  ...(basicUzytkownik ? { httpCredentials: { username: basicUzytkownik, password: basicHaslo } } : {}),
});
const strona = await kontekst.newPage();
try {
  await strona.goto(`${nexus}/api/auth/home/login?next=/`, { waitUntil: "domcontentloaded" });
  await strona.waitForURL((adres) => adres.pathname.replace(/\/$/, "") === "/login", { timeout: LIMIT_MS });
  const home = new URL(strona.url()).origin;
  krok(true, `strona logowania Nexus Home: ${bezZapytania(strona.url())}`);

  await strona.getByLabel("Adres e-mail").fill(email);
  await strona.getByLabel("Hasło", { exact: true }).fill(haslo);
  await strona.getByRole("button", { name: "Zaloguj się", exact: true }).click();
  await strona.waitForURL((cel) => cel.origin === nexus, { timeout: LIMIT_MS });
  krok(true, `powrót do Nexusa po zalogowaniu: ${bezZapytania(strona.url())}`);

  const sesja = await pobierz(strona, "/api/auth/me");
  let nazwa = "";
  try {
    nazwa = JSON.parse(sesja.tresc).username ?? "";
  } catch {
    nazwa = "";
  }
  krok(sesja.status === 200 && nazwa !== "", `sesja Nexusa: /api/auth/me ${sesja.status}`);

  const wylogowanie = await pobierz(strona, "/api/auth/logout", {
    method: "POST",
    headers: { "X-Nexus-Request": "1" },
  });
  krok(wylogowanie.status === 200, `wylogowanie z Nexusa: /api/auth/logout ${wylogowanie.status}`);
  const poWylogowaniu = await pobierz(strona, "/api/auth/me");
  krok(poWylogowaniu.status === 401, `sesja po wylogowaniu: /api/auth/me ${poWylogowaniu.status}`);

  // Wylogowanie z Home kończy też logowanie aplikacji w Home: test nie zostawia otwartych sesji.
  let adresWylogowania = "";
  try {
    adresWylogowania = JSON.parse(wylogowanie.tresc).wyloguj ?? "";
  } catch {
    adresWylogowania = "";
  }
  if (krok(adresWylogowania.startsWith(home), "adres wylogowania z Nexus Home")) {
    await strona.goto(adresWylogowania, { waitUntil: "domcontentloaded" });
    const stanHome = await strona.goto(`${home}/api/account/session`);
    const konto = stanHome && stanHome.ok() ? (await stanHome.json()).konto : undefined;
    krok(konto === null, "sesja Nexus Home po wylogowaniu zamknięta");
  }
} catch (blad) {
  krok(false, `${blad.message.split("\n")[0]} (adres: ${strona.url().split("?")[0]})`);
} finally {
  await przegladarka.close();
}
process.exit(bledy ? 1 : 0);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
