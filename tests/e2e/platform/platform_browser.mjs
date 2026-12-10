// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/platform/platform_browser.mjs
// Responsibility:   Implements platform_browser.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// Scenariusze platformy w przeglądarce (Playwright, Chromium); wywołuje je scenarios_platform.py.
//
//   strona <adres>                           wyrenderowana strona jako jeden wiersz JSON: {url, tekst, linki}
//   create-account <strona Nexusa> <aplikacja>  „Załóż konto” → Home z next → logowanie → powrót do aplikacji
//   linki-aplikacji <aplikacja>              logowanie kontem testowym; ostatni wiersz: JSON jak w „strona”
//
// Dane: E2E_EMAIL, E2E_HASLO, opcjonalnie E2E_BASIC_UZYTKOWNIK i E2E_BASIC_HASLO (hasło stagingu).
// Kroki to wiersze „OK …” albo „BŁĄD …”; kod 0 — wszystkie zielone. Konto testowe nie zostaje zalogowane.
import { createRequire } from "node:module";

const require = createRequire(
  `${process.env.E2E_PLAYWRIGHT_MODULY || `${process.env.DANACO_NEXUS_1_PROGRAMS_DIR}/code/node/lib/node_modules`}/`,
);
const { chromium } = require("playwright");

const LIMIT_MS = 30_000;
const [polecenie, ...argumenty] = process.argv.slice(2);
const { E2E_EMAIL: email, E2E_HASLO: haslo } = process.env;
const { E2E_BASIC_UZYTKOWNIK: basicUzytkownik, E2E_BASIC_HASLO: basicHaslo } = process.env;

let bledy = 0;
const krok = (ok, opis) => {
  console.log(`${ok ? "OK" : "BŁĄD"} ${opis}`);
  if (!ok) bledy += 1;
  return ok;
};
const bezZapytania = (wartosc) => {
  const url = new URL(wartosc);
  return url.origin + url.pathname;
};

const przegladarka = await chromium.launch();
const kontekst = await przegladarka.newContext({
  locale: "pl-PL",
  ...(basicUzytkownik ? { httpCredentials: { username: basicUzytkownik, password: basicHaslo } } : {}),
});
const strona = await kontekst.newPage();

const opisStrony = async () =>
  strona.evaluate(() => ({
    url: location.href,
    tekst: document.body.innerText,
    linki: [...document.querySelectorAll("a[href]")].map((a) => ({
      tekst: (a.textContent || "").trim(),
      href: a.href,
    })),
  }));

const zaloguj = async (poczatek, cel) => {
  await strona.goto(poczatek, { waitUntil: "domcontentloaded" });
  await strona.getByLabel("Adres e-mail").fill(email);
  await strona.getByLabel("Hasło", { exact: true }).fill(haslo);
  await strona.getByRole("button", { name: "Zaloguj się", exact: true }).click();
  await strona.waitForURL((adres) => adres.origin === cel, { timeout: LIMIT_MS });
};

const wyloguj = async (aplikacja) => {
  // Wylogowanie z aplikacji zwraca adres wylogowania z Home; test nie zostawia otwartych sesji.
  const odpowiedz = await strona.evaluate(async (adres) => {
    const wynik = await fetch(`${adres}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: { "X-Nexus-Request": "1" },
    });
    return { status: wynik.status, tresc: await wynik.text() };
  }, aplikacja);
  krok(odpowiedz.status === 200, `wylogowanie z aplikacji: ${odpowiedz.status}`);
  let adres = "";
  try {
    adres = JSON.parse(odpowiedz.tresc).wyloguj ?? "";
  } catch {
    adres = "";
  }
  if (adres) {
    await strona.goto(adres, { waitUntil: "domcontentloaded" });
    const stan = await strona.goto(`${new URL(adres).origin}/api/account/session`);
    const konto = stan && stan.ok() ? (await stan.json()).konto : undefined;
    krok(konto === null, "sesja Nexus Home po wylogowaniu zamknięta");
  } else {
    krok(false, "odpowiedź wylogowania bez adresu wylogowania z Nexus Home");
  }
};

try {
  if (polecenie === "strona") {
    const [adres] = argumenty;
    await strona.goto(adres, { waitUntil: "load", timeout: LIMIT_MS });
    await strona.waitForLoadState("networkidle", { timeout: LIMIT_MS }).catch(() => undefined);
    console.log(JSON.stringify(await opisStrony()));
  } else if (polecenie === "create-account") {
    const [stronaNexusa, aplikacja] = argumenty;
    const app = new URL(aplikacja).origin;
    await strona.goto(stronaNexusa, { waitUntil: "domcontentloaded" });
    await strona.getByRole("link", { name: /załóż konto/i }).first().click();
    await strona.waitForURL((adres) => adres.pathname.replace(/\/$/, "") === "/create-account", { timeout: LIMIT_MS });
    const home = new URL(strona.url()).origin;
    krok(home !== new URL(stronaNexusa).origin, `„Załóż konto” prowadzi do Nexus Home: ${bezZapytania(strona.url())}`);
    const nastepny = new URL(strona.url()).searchParams.get("next") ?? "";
    let zAplikacji = false;
    try {
      zAplikacji = new URL(nastepny, app).origin === app;
    } catch {
      zAplikacji = false;
    }
    krok(nastepny !== "" && zAplikacji, "adres zakładania konta niesie parametr next z powrotem do aplikacji");

    await strona.getByRole("link", { name: "Zaloguj się" }).first().click();
    await strona.waitForURL((adres) => adres.pathname.replace(/\/$/, "") === "/login", { timeout: LIMIT_MS });
    krok(Boolean(new URL(strona.url()).searchParams.get("next")), "parametr next przechodzi na stronę logowania");

    await strona.getByLabel("Adres e-mail").fill(email);
    await strona.getByLabel("Hasło", { exact: true }).fill(haslo);
    await strona.getByRole("button", { name: "Zaloguj się", exact: true }).click();
    await strona.waitForURL((adres) => adres.origin === app, { timeout: LIMIT_MS });
    krok(true, `powrót do aplikacji po zalogowaniu: ${bezZapytania(strona.url())}`);
    const sesja = await strona.evaluate(async (adres) => (await fetch(`${adres}/api/auth/me`, { credentials: "include" })).status, app);
    krok(sesja === 200, `sesja aplikacji po zalogowaniu: /api/auth/me ${sesja}`);
    await wyloguj(app);
  } else if (polecenie === "linki-aplikacji") {
    const [aplikacja] = argumenty;
    const app = new URL(aplikacja).origin;
    await strona.goto(`${app}/api/auth/home/login?next=/`, { waitUntil: "domcontentloaded" });
    await strona.waitForURL((adres) => adres.pathname.replace(/\/$/, "") === "/login", { timeout: LIMIT_MS });
    await strona.getByLabel("Adres e-mail").fill(email);
    await strona.getByLabel("Hasło", { exact: true }).fill(haslo);
    await strona.getByRole("button", { name: "Zaloguj się", exact: true }).click();
    await strona.waitForURL((adres) => adres.origin === app, { timeout: LIMIT_MS });
    await strona.waitForLoadState("networkidle", { timeout: LIMIT_MS }).catch(() => undefined);
    krok(true, `aplikacja po zalogowaniu: ${bezZapytania(strona.url())}`);
    const opis = await opisStrony();
    await wyloguj(app);
    console.log(JSON.stringify(opis));
  } else {
    console.error("Użycie: platform_browser.mjs strona|create-account|linki-aplikacji …");
    process.exitCode = 2;
  }
} catch (blad) {
  krok(false, `${blad.message.split("\n")[0]} (adres: ${strona.url().split("?")[0]})`);
} finally {
  await przegladarka.close();
}
process.exit(process.exitCode || (bledy ? 1 : 0));

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
