// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/nexus-home/tests/account.spec.mjs
// Responsibility:   Implements account.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import {
  test,
  expect,
  HASLO,
  ADRES_APLIKACJI,
  nowyAdres,
  zalozKontoPrzezApi,
  wyzwaniePkce,
  adresAuthorize,
} from "./help.mjs";

const wyloguj = (page) => page.getByRole("button", { name: "Wyloguj się" }).last().click();

test.afterEach(async ({ bledy }, info) => {
  if (info.title.includes("[bez kontroli konsoli]")) return;
  expect(bledy).toEqual([]);
});

test("rejestracja, panel, wylogowanie i ponowne logowanie", async ({ page }) => {
  const email = nowyAdres();
  await page.goto("/create-account");
  await page.getByLabel("Imię i nazwisko").fill("Anna Nowak");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(HASLO);
  await page.getByRole("checkbox", { name: /regulamin/ }).check();
  await page.getByRole("button", { name: "Załóż konto" }).click();

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("heading", { name: "Twoje konto", level: 1 })).toBeVisible();
  await expect(page.getByLabel("Imię i nazwisko")).toHaveValue("Anna Nowak");
  await expect(page.getByLabel("Adres e-mail", { exact: true })).toHaveValue(email);

  // Panel wczytuje sesję i urządzenia osobnymi żądaniami; wylogowanie w ich trakcie daje 401 w konsoli.
  await page.waitForLoadState("networkidle");
  await wyloguj(page);
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/login");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(HASLO);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByLabel("Imię i nazwisko")).toHaveValue("Anna Nowak");
});

async function zalozKontoFormularzem(page, email = nowyAdres()) {
  await page.getByLabel("Imię i nazwisko").fill("Anna Nowak");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(HASLO);
  await page.getByRole("checkbox", { name: /regulamin/ }).check();
  await page.getByRole("button", { name: "Załóż konto" }).click();
}

test("założenie konta z adresem aplikacji wraca do aplikacji", async ({ page }) => {
  const powrot = `${ADRES_APLIKACJI}/api/auth/home/login`;
  await page.route(`${ADRES_APLIKACJI}/**`, (trasa) =>
    trasa.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Aplikacja</title>" }),
  );
  await page.goto(`/login?next=${encodeURIComponent(powrot)}`);
  await page.getByRole("link", { name: "Załóż konto" }).last().click();
  await expect(page).toHaveURL(`/create-account?next=${encodeURIComponent(powrot)}`);
  await zalozKontoFormularzem(page);
  await page.waitForURL(powrot);
});

test("założenie konta z adresem spoza listy dozwolonych zostaje w Home", async ({ page }) => {
  await page.goto(`/create-account?next=${encodeURIComponent("https://obca-strona.example/przejecie")}`);
  await zalozKontoFormularzem(page);
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("heading", { name: "Twoje konto", level: 1 })).toBeVisible();
});

test("panel bez logowania kieruje na logowanie i wraca do konta [bez kontroli konsoli]", async ({ page }) => {
  const { email, haslo } = await zalozKontoPrzezApi(page.request);
  await page.context().clearCookies();
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login\?next=%2Faccount$/);
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(haslo);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/account$/);
});

test("logowanie z adresem powrotu wznawia logowanie aplikacji", async ({ page, baseURL }) => {
  const { email, haslo } = await zalozKontoPrzezApi(page.request);
  await page.context().clearCookies();
  const { weryfikator, wyzwanie } = wyzwaniePkce();

  await page.goto(adresAuthorize(baseURL, { wyzwanie }));
  await expect(page).toHaveURL(/\/login\?next=%2Foauth%2Fauthorize/);
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(haslo);
  await page.getByRole("button", { name: "Zaloguj się" }).click();

  await page.waitForURL(/\/oauth\/nexus-one\/callback\?/);
  const powrot = new URL(page.url());
  expect(powrot.searchParams.get("state")).toBe("stan-testowy");
  const kod = powrot.searchParams.get("code");
  expect(kod).toBeTruthy();
  await expect(page.getByRole("heading", { name: "Zalogowano" })).toBeVisible();

  const tokeny = await page.request.post("/oauth/token", {
    form: {
      grant_type: "authorization_code",
      client_id: "nexus-one-desktop",
      code: kod,
      redirect_uri: `${baseURL}/oauth/nexus-one/callback`,
      code_verifier: weryfikator,
    },
  });
  expect(tokeny.status()).toBe(200);

  await page.goto("/account");
  const wiersz = page.getByRole("listitem").filter({ hasText: "Laptop testowy" });
  await expect(wiersz).toBeVisible();
  await wiersz.getByRole("button", { name: "Wyloguj aplikację Laptop testowy" }).click();
  await expect(page.getByText("Aplikacja Laptop testowy została wylogowana.")).toBeVisible();
  await expect(page.getByText("Żadna aplikacja nie jest teraz zalogowana tym kontem.")).toBeVisible();
});

test("obcy adres powrotu jest ignorowany", async ({ page }) => {
  const { email, haslo } = await zalozKontoPrzezApi(page.request);
  await page.context().clearCookies();
  await page.goto("/login?next=%2F%2Fobcy.example%2Fkonto");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(haslo);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/account$/);
});

test("zalogowany na stronie logowania trafia od razu do konta", async ({ page }) => {
  await zalozKontoPrzezApi(page.request);
  await page.goto("/login");
  await expect(page).toHaveURL(/\/account$/);
});

test("błędne hasło pokazuje komunikat po polsku i zostawia formularz [bez kontroli konsoli]", async ({ page }) => {
  const { email } = await zalozKontoPrzezApi(page.request);
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill("zupelnie-inne-haslo");
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Nieprawidłowy adres e-mail lub hasło" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Zaloguj się" })).toBeEnabled();
  await expect(page).toHaveURL(/\/login$/);
});

test("walidacja pól przed wysłaniem", async ({ page }) => {
  await page.goto("/create-account");
  await page.getByRole("button", { name: "Załóż konto" }).click();
  await expect(page.getByText("Wpisz adres e-mail.")).toBeVisible();
  await expect(page.getByText("Wpisz hasło.")).toBeVisible();
  await expect(page.getByText("Bez akceptacji warunków świadczenia usługi nie założysz konta.")).toBeVisible();
  await page.getByLabel("Adres e-mail").fill("bez-malpy");
  await page.getByLabel("Hasło", { exact: true }).fill("krotkie");
  await page.getByRole("button", { name: "Załóż konto" }).click();
  await expect(page.getByText("Ten adres e-mail ma błędny format")).toBeVisible();
  await expect(page.getByText("Hasło musi mieć co najmniej 12 znaków.")).toBeVisible();
});

test("zajęty adres przy rejestracji daje komunikat zaplecza [bez kontroli konsoli]", async ({ page }) => {
  const { email } = await zalozKontoPrzezApi(page.request);
  await page.context().clearCookies();
  await page.goto("/create-account");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(HASLO);
  await page.getByRole("checkbox", { name: /regulamin/ }).check();
  await page.getByRole("button", { name: "Załóż konto" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Konto o tym adresie już istnieje" })).toBeVisible();
});

test("wstrzymane zakładanie kont pokazuje komunikat zamiast formularza [bez kontroli konsoli]", async ({ page }) => {
  await page.route("**/api/account/state", (trasa) => trasa.fulfill({ json: { registration_open: false } }));
  await page.goto("/create-account");
  await expect(page.getByRole("heading", { name: "Zakładanie kont jest wstrzymane" })).toBeVisible();
  await expect(page.locator("#rejestracja-formularz")).toBeHidden();
});

test("awaria sieci przy logowaniu daje zrozumiały komunikat [bez kontroli konsoli]", async ({ page }) => {
  await page.goto("/login");
  await page.route("**/api/account/login", (trasa) => trasa.abort());
  await page.getByLabel("Adres e-mail").fill("ktos@example.com");
  await page.getByLabel("Hasło", { exact: true }).fill(HASLO);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Nie udało się połączyć z serwerem" })).toBeVisible();
});

test("zmiana profilu jest zapisywana", async ({ page }) => {
  await zalozKontoPrzezApi(page.request);
  await page.goto("/account");
  await page.getByLabel("Imię i nazwisko").fill("Jan Zmieniony");
  await page.getByLabel("Firma").fill("Warsztat Kowalski");
  await page.getByRole("button", { name: "Zapisz zmiany" }).click();
  await expect(page.getByText("Zapisano zmiany.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Imię i nazwisko")).toHaveValue("Jan Zmieniony");
  await expect(page.getByLabel("Firma")).toHaveValue("Warsztat Kowalski");
});

test("zmiana hasła: błąd przy złym obecnym, sukces i logowanie nowym [bez kontroli konsoli]", async ({ page }) => {
  const { email, haslo } = await zalozKontoPrzezApi(page.request);
  await page.goto("/account");
  const nowe = "zupelnie-nowe-haslo-2026";
  await page.getByLabel("Obecne hasło").fill("to-nie-jest-haslo");
  await page.getByLabel("Nowe hasło").fill(nowe);
  await page.getByRole("button", { name: "Zmień hasło" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Obecne hasło jest nieprawidłowe" })).toBeVisible();

  await page.getByLabel("Obecne hasło").fill(haslo);
  await page.getByRole("button", { name: "Zmień hasło" }).click();
  await expect(page.getByText("Hasło zostało zmienione.")).toBeVisible();
  await expect(page.getByLabel("Obecne hasło")).toHaveValue("");

  await wyloguj(page);
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/login");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(nowe);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/account$/);
});

test("zmiana hasła z wylogowaniem wszędzie kończy sesję", async ({ page }) => {
  const { haslo } = await zalozKontoPrzezApi(page.request);
  await page.goto("/account");
  await page.getByLabel("Obecne hasło").fill(haslo);
  await page.getByLabel("Nowe hasło").fill("kolejne-haslo-testowe-2026");
  await page.getByLabel("Wyloguj mnie ze wszystkich urządzeń i aplikacji").check();
  await page.getByRole("button", { name: "Zmień hasło" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Faccount$/);
});

test("błąd wczytania konta i listy aplikacji ma ponowienie [bez kontroli konsoli]", async ({ page }) => {
  await zalozKontoPrzezApi(page.request);
  await page.route("**/api/account/me", (trasa) => trasa.abort());
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Nie udało się wczytać konta" })).toBeVisible();
  await page.unroute("**/api/account/me");
  await page.route("**/api/account/devices", (trasa) => trasa.fulfill({ status: 500, json: { detail: "wewnętrzny błąd" } }));
  await page.getByRole("button", { name: "Spróbuj ponownie" }).click();
  await expect(page.getByRole("heading", { name: "Twoje konto" })).toBeVisible();
  const komunikat = page.getByRole("alert").filter({ hasText: "Coś poszło nie tak po naszej stronie" });
  await expect(komunikat).toBeVisible();
  await expect(page.getByText("wewnętrzny błąd")).toHaveCount(0);
  await page.unroute("**/api/account/devices");
  await page.getByRole("button", { name: "Spróbuj ponownie" }).click();
  await expect(page.getByText("Żadna aplikacja nie jest teraz zalogowana tym kontem.")).toBeVisible();
});

test("sekcja planu pokazuje plan z API", async ({ page }) => {
  await zalozKontoPrzezApi(page.request);
  await page.goto("/account");
  const plan = page.locator("#plan");
  await expect(plan.getByText("Obecny plan")).toBeVisible();
  await expect(plan.locator("[data-plan]")).toHaveText("Nexus Free");
});

test("formularze strony głównej działają na prawdziwym API", async ({ page }) => {
  const email = nowyAdres();
  await page.goto("/");
  await page.locator("#rejestracja").getByLabel("Adres e-mail").fill(email);
  await page.locator("#rejestracja").getByLabel("Hasło", { exact: true }).fill(HASLO);
  await page.locator("#rejestracja").getByRole("checkbox").check();
  await page.locator("#rejestracja").getByRole("button", { name: "Załóż konto" }).click();
  await expect(page).toHaveURL(/\/account$/);

  await page.goto("/");
  await expect(page.getByRole("link", { name: "Twoje konto" }).first()).toBeVisible();
  await page.context().clearCookies();
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) {
    await menu.click();
    await page.getByRole("navigation", { name: "Główna" }).getByRole("link", { name: "Zaloguj się" }).click();
  } else {
    await page.getByRole("button", { name: "Zaloguj się" }).click();
  }
  const okno = page.getByRole("dialog");
  await okno.getByLabel("Adres e-mail").fill(email);
  await okno.getByLabel("Hasło", { exact: true }).fill(HASLO);
  await okno.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/account$/);
});

test("sekcja aplikacji pokazuje stan z konfiguracji: Nexus One i Nexus Mail są w przygotowaniu", async ({ page }) => {
  await zalozKontoPrzezApi(page.request);
  await page.goto("/account");
  const aplikacje = page.locator("#aplikacje");
  await expect(aplikacje.getByRole("listitem")).toHaveCount(3);
  const mail = aplikacje.getByRole("listitem").filter({ hasText: "Nexus Mail" });
  await expect(mail.getByText("W przygotowaniu")).toBeVisible();
  // Bez adresu z konfiguracji nie ma wejścia do aplikacji; stały odnośnik do strony produktu zostaje.
  await expect(mail.getByRole("link", { name: "Otwórz Nexus Mail" })).toHaveCount(0);
  await expect(mail.getByRole("link", { name: "Strona produktu Nexus Mail" })).toHaveAttribute("href", "/nexus-mail");
});

test("panel nie pokazuje tekstu null w sekcjach bez danych", async ({ page }) => {
  await zalozKontoPrzezApi(page.request);
  await page.goto("/account");
  await expect(page.locator("#klucze-dostepu").getByText("Nie masz jeszcze żadnego klucza dostępu.")).toBeVisible();
  await expect(page.locator("#polaczenia .stan-listy")).toBeVisible();
  for (const sekcja of ["#klucze-dostepu", "#polaczenia"]) {
    await expect(page.locator(sekcja)).not.toContainText(/\bnull\b/);
  }
});

test("profil zapisuje NIP i adres do faktury, a błędny NIP daje komunikat zaplecza [bez kontroli konsoli]", async ({ page }) => {
  await zalozKontoPrzezApi(page.request);
  await page.goto("/account");
  await page.getByLabel("NIP").fill("5482734803");
  await page.getByRole("button", { name: "Zapisz zmiany" }).click();
  await expect(page.getByText("Ten NIP ma błędną sumę kontrolną.")).toBeVisible();
  await page.getByLabel("NIP").fill("548-273-48-02");
  await page.getByLabel("Ulica i numer").fill("Rynek 1");
  await page.getByLabel("Kod pocztowy").fill("43-400");
  await page.getByLabel("Miejscowość").fill("Cieszyn");
  await page.getByRole("button", { name: "Zapisz zmiany" }).click();
  await expect(page.getByText("Zapisano zmiany.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("NIP")).toHaveValue("5482734802");
  await expect(page.getByLabel("Miejscowość")).toHaveValue("Cieszyn");
});

test("prośba o zmianę adresu e-mail wymaga hasła i zapowiada odsyłacz", async ({ page }) => {
  const { haslo } = await zalozKontoPrzezApi(page.request);
  await page.goto("/account");
  const formularz = page.locator("#adres-formularz");
  await formularz.getByLabel("Nowy adres e-mail").fill(nowyAdres());
  await formularz.getByLabel("Hasło", { exact: true }).fill(haslo);
  await formularz.getByRole("button", { name: "Zmień adres" }).click();
  await expect(formularz.getByText(/Wysłaliśmy odsyłacz na adres/)).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
