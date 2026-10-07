import { test, expect, zalozKontoPrzezApi } from "./pomoc.mjs";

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
