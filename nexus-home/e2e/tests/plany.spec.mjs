import { DatabaseSync } from "node:sqlite";
import { test, expect, HASLO, NAGLOWEK, nowyAdres, zalozKontoPrzezApi } from "./pomoc.mjs";

test.afterEach(async ({ bledy }, info) => {
  if (info.title.includes("[bez kontroli konsoli]")) return;
  expect(bledy).toEqual([]);
});

// Rejestracja przez API zostawia w kontekście przeglądarki ciasteczko sesji.
async function zaloguj(page) {
  await zalozKontoPrzezApi(page.request);
  await page.goto("/konto");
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

test("odsyłacz /konto#plan przechodzi na stronę planu", async ({ page }) => {
  await zalozKontoPrzezApi(page.request);
  await page.goto("/konto#plan");
  await expect(page).toHaveURL(/\/konto\/plany$/);
  await expect(page.getByRole("heading", { name: "Plan i płatności", level: 1 })).toBeVisible();
});

test("strona planu bez logowania kieruje na logowanie z adresem powrotu [bez kontroli konsoli]", async ({ page }) => {
  await page.goto("/konto/plany");
  await expect(page).toHaveURL(/\/zaloguj\?next=%2Fkonto%2Fplany$/);
});

// Plan Grupa nadany ręcznie w bazie: bez Stripe w testach to jedyna droga do założenia grupy.
function nadajPlanGrupy(email) {
  const baza = new DatabaseSync(`${process.env.E2E_DANE}/konta.db`);
  try {
    baza.prepare("UPDATE portal_users SET plan = 'zespol' WHERE email = ?").run(email);
  } finally {
    baza.close();
  }
}

async function zaproszenieDoGrupy(playwright, baseURL, zaproszony) {
  const zalozyciel = await playwright.request.newContext({ baseURL, extraHTTPHeaders: NAGLOWEK });
  try {
    const { email } = await zalozKontoPrzezApi(zalozyciel);
    nadajPlanGrupy(email);
    expect((await zalozyciel.post("/api/konto/grupa", { data: { nazwa: "Pracownia" } })).status()).toBe(201);
    const odpowiedz = await zalozyciel.post("/api/konto/grupa/zaproszenia", { data: { email: zaproszony } });
    expect(odpowiedz.status()).toBe(201);
    return (await odpowiedz.json()).odsylacz;
  } finally {
    await zalozyciel.dispose();
  }
}

async function przyjmijZaproszenie(page) {
  await expect(page).toHaveURL(/\/konto\/plany$/);
  await expect(page.getByRole("heading", { name: "Zaproszenie do grupy", level: 2 })).toBeVisible();
  await expect(page.getByText("zaprasza Cię do grupy Pracownia")).toBeVisible();
  await page.getByRole("button", { name: "Dołącz do grupy" }).click();
  await expect(page.getByText("Dołączono do grupy Pracownia.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Zaproszenie do grupy", level: 2 })).toBeHidden();
}

test("odsyłacz zaproszenia bez konta prowadzi przez założenie konta do przyjęcia [bez kontroli konsoli]", async ({
  page,
  playwright,
  baseURL,
}) => {
  const email = nowyAdres();
  const odsylacz = await zaproszenieDoGrupy(playwright, baseURL, email);
  expect(odsylacz).toMatch(/\/konto\/plany#zaproszenie=/);

  await page.goto(odsylacz);
  // Token zostaje w przeglądarce: adres logowania niesie tylko ścieżkę powrotu.
  await expect(page).toHaveURL(/\/zaloguj\?next=%2Fkonto%2Fplany$/);
  await page.getByRole("link", { name: "Załóż konto" }).last().click();
  await expect(page).toHaveURL(/\/zaloz-konto\?next=%2Fkonto%2Fplany$/);
  await page.getByLabel("Imię i nazwisko").fill("Ewa Zaproszona");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(HASLO);
  await page.getByRole("checkbox", { name: /regulamin/ }).check();
  await page.getByRole("button", { name: "Załóż konto" }).click();

  await przyjmijZaproszenie(page);
});

test("odsyłacz zaproszenia dla istniejącego konta wraca po logowaniu do przyjęcia [bez kontroli konsoli]", async ({
  page,
  playwright,
  baseURL,
}) => {
  const { email, haslo } = await zalozKontoPrzezApi(page.request);
  await page.context().clearCookies();
  const odsylacz = await zaproszenieDoGrupy(playwright, baseURL, email);

  await page.goto(odsylacz);
  await expect(page).toHaveURL(/\/zaloguj\?next=%2Fkonto%2Fplany$/);
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(haslo);
  await page.getByRole("button", { name: "Zaloguj się" }).click();

  await przyjmijZaproszenie(page);
});

test("zalogowany zaproszony przyjmuje zaproszenie od razu z odsyłacza", async ({ page, playwright, baseURL }) => {
  const { email } = await zalozKontoPrzezApi(page.request);
  const odsylacz = await zaproszenieDoGrupy(playwright, baseURL, email);
  await page.goto(odsylacz);
  await expect(page.getByRole("heading", { name: "Zaproszenie do grupy", level: 2 })).toBeVisible();
  await page.getByRole("button", { name: "Dołącz do grupy" }).click();
  await expect(page.getByText("Dołączono do grupy Pracownia.")).toBeVisible();
  await expect(page).toHaveURL(/\/konto\/plany$/);
});
