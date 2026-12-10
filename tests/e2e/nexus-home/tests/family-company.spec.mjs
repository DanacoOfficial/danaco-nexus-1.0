// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/nexus-home/tests/family-company.spec.mjs
// Responsibility:   Implements family-company.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import { test, expect, zalozKontoPrzezApi } from "./help.mjs";

const DZIECKO = "4f0c8f2e-5f55-4a52-9d23-1d5e9f4f6a11";
const RODZIC = "9a3c5b1e-7d54-4d8c-8c49-2b6a1f0e7c22";

test.afterEach(async ({ bledy }, info) => {
  if (info.title.includes("[bez kontroli konsoli]")) return;
  expect(bledy).toEqual([]);
});

async function zalogowany(page, request) {
  const { email, haslo } = await zalozKontoPrzezApi(request);
  await page.goto("/login");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(haslo);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/account$/);
}

const odpowiedzJson = (route, dane, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(dane) });

function rodzinaRodzica(ustawienia) {
  return {
    rodzina: {
      id: "r1",
      nazwa: "Nowakowie",
      moja_rola: "rodzic",
      zaproszenia_aktywne: 0,
      czlonkowie: [
        { konto_id: RODZIC, email: "ania@example.com", nazwa: "Ania Nowak", rola: "rodzic", dolaczyl_at: "2026-10-11T08:00:00+00:00" },
        { konto_id: DZIECKO, email: "kuba@example.com", nazwa: "Kuba", rola: "dziecko", dolaczyl_at: "2026-10-11T08:05:00+00:00" },
      ],
      ustawienia_dzieci: { [DZIECKO]: ustawienia },
    },
  };
}

const USTAWIENIA = {
  tryb_filtra: "blocklist",
  hosty_dozwolone: [],
  hosty_blokowane: ["gry.example.com"],
  bezpieczne_wyszukiwanie: true,
  blokada_incognito: true,
  zmieniono_at: "2026-10-11T08:05:00+00:00",
};

test("bez skonfigurowanego Nexusa i Sync sekcje mówią, że będą dostępne wkrótce", async ({ page, request }) => {
  await zalogowany(page, request);
  for (const nazwa of ["Rodzina", "Organizacja", "Synchronizacja Nexus One"]) {
    const sekcja = page.getByRole("region", { name: nazwa });
    await expect(sekcja.getByText("Ta część konta będzie dostępna wkrótce.")).toBeVisible();
  }
});

test("rodzic zmienia ustawienia dziecka, a błędny wiersz listy jest wskazany [bez kontroli konsoli]", async ({ page, request }) => {
  await zalogowany(page, request);
  let zapisane = null;
  await page.route("**/api/account/family", (route) => odpowiedzJson(route, rodzinaRodzica(USTAWIENIA)));
  await page.route(`**/api/account/family/children/${DZIECKO}/rules`, async (route) => {
    const cialo = route.request().postDataJSON();
    if (cialo.hosty_blokowane.includes("to nie host")) {
      return odpowiedzJson(route, { detail: "Popraw zaznaczone pola.", kod: "bledne_dane", pola: { "hosty_blokowane/1": "x" } }, 422);
    }
    zapisane = cialo;
    return odpowiedzJson(route, { ...USTAWIENIA, ...cialo });
  });
  await page.reload();
  const sekcja = page.getByRole("region", { name: "Rodzina" });
  await expect(sekcja.getByText("blokuje 1 strona")).toBeVisible();

  await sekcja.getByRole("button", { name: "Ustawienia dla: Kuba" }).click();
  const lista = sekcja.getByLabel("Zablokowane strony (jedna w wierszu)");
  await lista.fill("gry.example.com\nto nie host");
  await sekcja.getByRole("button", { name: "Zapisz ustawienia" }).click();
  await expect(sekcja.getByText("To nie jest nazwa strony, na przykład wikipedia.org. Sprawdź wiersz 2.")).toBeVisible();

  await lista.fill("gry.example.com\nhazard.example");
  await sekcja.getByRole("radio", { name: "Tylko wskazane strony" }).check();
  await sekcja.getByLabel("Dozwolone strony (jedna w wierszu)").fill("wikipedia.org");
  await sekcja.getByRole("button", { name: "Zapisz ustawienia" }).click();
  await expect.poll(() => zapisane?.tryb_filtra).toBe("allowlist");
  expect(zapisane.hosty_dozwolone).toEqual(["wikipedia.org"]);
  await expect(sekcja.getByText("Zapisano ustawienia dla: Kuba.")).toBeVisible();
});

test("rodzic tworzy kod zaproszenia i widzi go razem z terminem ważności", async ({ page, request }) => {
  await zalogowany(page, request);
  await page.route("**/api/account/family", (route) => odpowiedzJson(route, rodzinaRodzica(USTAWIENIA)));
  await page.route("**/api/account/family/invitations", (route) =>
    // Panel pokazuje tylko kod, który jeszcze nie wygasł, dlatego termin liczy się od chwili testu.
    odpowiedzJson(route, { kod: "ABCDEFGHJK", rola: "dziecko", wygasa_at: new Date(Date.now() + 15 * 60_000).toISOString() }, 201));
  await page.reload();
  const sekcja = page.getByRole("region", { name: "Rodzina" });
  await sekcja.getByRole("button", { name: "Utwórz kod zaproszenia" }).click();
  await expect(sekcja.getByText("ABCDEFGHJK")).toBeVisible();
  await expect(sekcja.getByText(/Wpisz go na koncie dziecka/)).toBeVisible();
});

test("dziecko widzi ograniczenia tylko do odczytu i nie ma przycisków zmian", async ({ page, request }) => {
  await zalogowany(page, request);
  await page.route("**/api/account/family", (route) =>
    odpowiedzJson(route, {
      rodzina: {
        id: "r1",
        nazwa: "Nowakowie",
        moja_rola: "dziecko",
        czlonkowie: [{ konto_id: RODZIC, email: "ania@example.com", nazwa: "Ania Nowak", rola: "rodzic", dolaczyl_at: "x" }],
        ustawienia: USTAWIENIA,
      },
    }));
  await page.reload();
  const sekcja = page.getByRole("region", { name: "Rodzina" });
  await expect(sekcja.getByText(/objęte opieką rodzicielską/)).toBeVisible();
  await expect(sekcja.getByRole("button")).toHaveCount(0);
});

test("administrator organizacji ustawia zasady z katalogu", async ({ page, request }) => {
  await zalogowany(page, request);
  let zapisane = null;
  const organizacja = {
    organizacja: {
      id: "o1",
      nazwa: "Firma",
      moja_rola: "administrator",
      zasady: {},
      zaproszenia_aktywne: 0,
      czlonkowie: [{ konto_id: RODZIC, email: "ania@example.com", nazwa: "Ania Nowak", rola: "administrator", dolaczyl_at: "x" }],
    },
  };
  await page.route("**/api/account/organization", (route) => odpowiedzJson(route, organizacja));
  await page.route("**/api/account/organization/directory-rules", (route) =>
    odpowiedzJson(route, {
      wersja: 1,
      zasady: [
        { nazwa: "IncognitoModeAvailability", typ: "integer", grupa: "Prywatność", etykieta: "Tryb incognito", opis: "Czy można otwierać okna incognito.",
          opcje: [{ wartosc: 0, etykieta: "Dostępny" }, { wartosc: 1, etykieta: "Wyłączony" }] },
        { nazwa: "URLBlocklist", typ: "list", grupa: "Strony", etykieta: "Zablokowane adresy", opis: "Adresy bez dostępu." },
      ],
    }));
  await page.route("**/api/account/organization/rules", (route) => {
    zapisane = route.request().postDataJSON();
    return odpowiedzJson(route, { zasady: zapisane.zasady });
  });
  await page.reload();
  const sekcja = page.getByRole("region", { name: "Organizacja" });
  await sekcja.getByLabel("Tryb incognito").first().check();
  await sekcja.locator("#organizacja-zasada-IncognitoModeAvailability").selectOption("1");
  await sekcja.getByLabel("Zablokowane adresy").first().check();
  await sekcja.locator("#organizacja-zasada-URLBlocklist").fill("hazard.example\n\nkasyno.example");
  await sekcja.getByRole("button", { name: "Zapisz zasady" }).click();
  await expect.poll(() => zapisane?.zasady).toEqual({
    IncognitoModeAvailability: 1,
    URLBlocklist: ["hazard.example", "kasyno.example"],
  });
  await expect(sekcja.getByText("Zasady zostały zapisane.")).toBeVisible();
});

test("dane synchronizacji: lista i czyszczenie wymaga hasła [bez kontroli konsoli]", async ({ page, request }) => {
  await zalogowany(page, request);
  await page.route("**/api/account/sync", (route) => {
    if (route.request().method() === "DELETE") {
      // Błędne hasło sprawdza prawdziwe zaplecze, które odpowiada 401 z kodem złego hasła.
      return route.request().postDataJSON().password === "haslo-testowe-2026-abc"
        ? route.fulfill({ status: 204 })
        : route.continue();
    }
    return odpowiedzJson(route, {
      typy: [{ etykieta: "Zakładki", elementy: 120 }],
      przegladarki: [{ nazwa: "Laptop", system: "linux", wersja: "154.0.8037.1004", ostatnio_at: "2026-10-11T08:00:00+00:00" }],
    });
  });
  await page.reload();
  const sekcja = page.getByRole("region", { name: "Synchronizacja Nexus One" });
  await expect(sekcja.getByText("120 elementów")).toBeVisible();
  await expect(sekcja.getByText("Laptop")).toBeVisible();
  await sekcja.getByRole("button", { name: "Wyczyść dane synchronizacji" }).click();
  await sekcja.getByLabel("Hasło do konta").fill("zle-haslo");
  await sekcja.getByRole("button", { name: "Wyczyść dane synchronizacji" }).last().click();
  await expect(sekcja.getByText("Hasło jest nieprawidłowe. Wpisz je ponownie.")).toBeVisible();
  await sekcja.getByLabel("Hasło do konta").fill("haslo-testowe-2026-abc");
  await sekcja.getByRole("button", { name: "Wyczyść dane synchronizacji" }).last().click();
  await expect(sekcja.getByText("Dane synchronizacji zostały wyczyszczone.")).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
