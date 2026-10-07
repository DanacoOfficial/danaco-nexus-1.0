import { createHash, randomBytes } from "node:crypto";
import { test as bazowy, expect } from "@playwright/test";

export const HASLO = "haslo-testowe-2026-abc";
export const NAGLOWEK = { "X-Nexus-Request": "1" };
// Ten sam adres co w NEXUS_HOME_POWROT_DOZWOLONE z playwright.config.mjs; pod nim nic nie działa,
// więc testy podstawiają odpowiedź aplikacji przez page.route.
export const ADRES_APLIKACJI = `http://localhost:${process.env.E2E_PORT_APLIKACJI || "19102"}`;

let licznik = 0;
export const nowyAdres = () => `osoba-${process.pid}-${Date.now()}-${licznik++}@example.com`;

export async function zalozKontoPrzezApi(request, email = nowyAdres(), haslo = HASLO) {
  const odpowiedz = await request.post("/api/konto/rejestracja", {
    data: { email, password: haslo, name: "Jan Kowalski" },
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
      await use(bledy);
    },
    { auto: true },
  ],
});
export { expect };
