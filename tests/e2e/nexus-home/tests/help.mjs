// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/nexus-home/tests/help.mjs
// Responsibility:   Implements help.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import { createHash, randomBytes } from "node:crypto";
import { test as bazowy, expect } from "@playwright/test";

export const HASLO = "haslo-testowe-2026-abc";
export const NAGLOWEK = { "X-Nexus-Request": "1" };
// Ten sam adres co w DANACO_NEXUS_1_HOME_RETURN_ALLOWED z playwright.config.mjs; pod nim nic nie działa,
// więc testy podstawiają odpowiedź aplikacji przez page.route.
export const ADRES_APLIKACJI = `http://localhost:${process.env.E2E_PORT_APLIKACJI || "19102"}`;

let licznik = 0;
export const nowyAdres = () => `osoba-${process.pid}-${Date.now()}-${licznik++}@example.com`;

export async function zalozKontoPrzezApi(request, email = nowyAdres(), haslo = HASLO) {
  const odpowiedz = await request.post("/api/account/registration", {
    data: { email, password: haslo, name: "Jan Kowalski", zgoda: true },
    headers: NAGLOWEK,
  });
  expect(odpowiedz.status()).toBe(201);
  return { email, haslo };
}

export const wyzwaniePkce = () => {
  const weryfikator = randomBytes(32).toString("base64url");
  return { weryfikator, wyzwanie: createHash("sha256").update(weryfikator).digest("base64url") };
};

export function adresAuthorize(baza, { wyzwanie, stan = "stan-testowy", nazwaUrzadzenia = "Laptop testowy" }) {
  const parametry = new URLSearchParams({
    client_id: "nexus-one-desktop",
    redirect_uri: `${baza}/oauth/nexus-one/callback`,
    response_type: "code",
    scope: "openid email profile offline_access",
    state: stan,
    nonce: "nonce-testowy",
    code_challenge: wyzwanie,
    code_challenge_method: "S256",
    device_id: "urzadzenie-testowe",
    device_name: nazwaUrzadzenia,
  });
  return `/oauth/authorize?${parametry}`;
}

// Strona nie może zgłaszać błędów skryptów, konsoli (w tym naruszeń CSP) ani nieudanych żądań.
export const test = bazowy.extend({
  bledy: [
    async ({ page }, use) => {
      const bledy = [];
      page.on("pageerror", (blad) => bledy.push(`pageerror: ${blad.message}`));
      page.on("console", (wpis) => { if (wpis.type() === "error") bledy.push(`console: ${wpis.text()}`); });
      page.on("requestfailed", (zadanie) => bledy.push(`requestfailed: ${zadanie.url()}`));
      // Konsola przeglądarki nie podaje adresu odpowiedzi 5xx, dlatego wpis z adresem dodaje ten słuchacz.
      page.on("response", (odpowiedz) => {
        if (odpowiedz.status() >= 500) bledy.push(`response ${odpowiedz.status()}: ${odpowiedz.url()}`);
      });
      await use(bledy);
    },
    { auto: true },
  ],
});
export { expect };

const POCZTA = `http://127.0.0.1:${process.env.E2E_PORT_POCZTY || "19104"}`;

// Odsyłacz z najnowszej wiadomości do `adres` o temacie zawierającym `temat` (Mailpit, czekanie do 15 s).
export async function odsylaczZPoczty(request, adres, temat) {
  const zapytanie = encodeURIComponent(`to:"${adres}" subject:"${temat}"`);
  let wiadomosc;
  await expect
    .poll(async () => {
      const wynik = await (await request.get(`${POCZTA}/api/v1/search?query=${zapytanie}`)).json();
      wiadomosc = wynik.messages?.[0];
      return Boolean(wiadomosc);
    }, { timeout: 15_000 })
    .toBe(true);
  const tresc = await (await request.get(`${POCZTA}/api/v1/message/${wiadomosc.ID}`)).json();
  const odsylacz = tresc.Text.match(/https?:\/\/\S+#token=[\w-]+/);
  return { tresc, odsylacz: odsylacz ? odsylacz[0] : "" };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
