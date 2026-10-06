// Test formularza kontaktowego w przeglądarce z podstawionym API (bez wysyłania wiadomości do aplikacji).
//
//   node narzedzia/kontrola/formularz.mjs <adres podglądu>
//
// Sprawdza: walidację po stronie strony (komunikat, aria-invalid, fokus), kształt żądania
// (POST JSON, nagłówek aplikacji, pola name/email/subject/message) oraz komunikaty dla 201, 422, 429
// i błędu sieci. Kod wyjścia 1 przy pierwszym niespełnionym warunku.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.WITRYNA_PRZEGLADARKI ?? "/danaco/programy/web/playwright";
const { chromium } = require(process.env.PLAYWRIGHT_MODUL ?? "/danaco/programy/kod/node/lib/node_modules/playwright");

const adres = process.argv[2];
if (!adres) throw new Error("Użycie: formularz.mjs <adres podglądu>");

const wymagaj = (warunek, opis) => {
  if (!warunek) { console.error(`NIE: ${opis}`); process.exitCode = 1; throw new Error(opis); }
  console.log(`tak: ${opis}`);
};

const przegladarka = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const karta = await przegladarka.newPage({ locale: "pl-PL" });
  let odpowiedz = { status: 201, body: '{"ok":true}' };
  let zadanie = null;
  await karta.route("**/api/portal/kontakt", async (trasa) => {
    zadanie = { metoda: trasa.request().method(), naglowki: trasa.request().headers(), tresc: trasa.request().postDataJSON() };
    if (odpowiedz === "siec") return trasa.abort("failed");
    return trasa.fulfill({ status: odpowiedz.status, contentType: "application/json", body: odpowiedz.body });
  });
  await karta.goto(`${adres}/kontakt`, { waitUntil: "networkidle" });
  const komunikat = karta.locator("[data-komunikat]");

  wymagaj(await karta.locator("form[data-kontakt]").isVisible(), "formularz widoczny ze skryptem");
  await karta.getByRole("button", { name: "Wyślij wiadomość" }).click();
  wymagaj((await komunikat.textContent()).includes("imię i nazwisko"), "pusty formularz: komunikat o imieniu");
  wymagaj(await karta.locator("#kontakt-imie").getAttribute("aria-invalid") === "true", "pole imienia oznaczone aria-invalid");
  wymagaj(await karta.evaluate(() => document.activeElement?.id) === "kontakt-imie", "fokus wraca do pola imienia");

  await karta.fill("#kontakt-imie", "Jan Próbny");
  await karta.fill("#kontakt-poczta", "jan@przyklad");
  await karta.getByRole("button", { name: "Wyślij wiadomość" }).click();
  wymagaj((await komunikat.textContent()).includes("adres e-mail"), "zły adres: komunikat o adresie");
  wymagaj(zadanie === null, "przy błędach walidacji nic nie idzie do API");

  await karta.fill("#kontakt-poczta", "jan@przyklad.pl");
  await karta.fill("#kontakt-temat", "Plan Grupa");
  await karta.fill("#kontakt-tresc", "Chcę przepisać 300 faktur ze skanów do arkusza.");
  await karta.getByRole("button", { name: "Wyślij wiadomość" }).click();
  await karta.waitForFunction(() => document.querySelector("[data-komunikat]").classList.contains("komunikat--sukces"));
  wymagaj(zadanie.metoda === "POST", "żądanie POST");
  wymagaj(zadanie.naglowki["x-nexus-request"] === "1", "nagłówek X-Nexus-Request: 1");
  wymagaj((zadanie.naglowki["content-type"] ?? "").startsWith("application/json"), "treść JSON");
  wymagaj(JSON.stringify(Object.keys(zadanie.tresc).sort()) === JSON.stringify(["email", "message", "name", "subject"]), "pola name, email, subject, message");
  wymagaj(zadanie.tresc.name === "Jan Próbny" && zadanie.tresc.email === "jan@przyklad.pl", "wartości pól bez zmian");
  wymagaj((await komunikat.textContent()).includes("Wiadomość przyjęta"), "201: komunikat o przyjęciu");
  wymagaj(await karta.inputValue("#kontakt-imie") === "", "201: formularz wyczyszczony");

  const wyslijPonownie = async () => {
    await karta.fill("#kontakt-imie", "Jan Próbny");
    await karta.fill("#kontakt-poczta", "jan@przyklad.pl");
    await karta.fill("#kontakt-tresc", "Chcę przepisać 300 faktur ze skanów do arkusza.");
    await karta.getByRole("button", { name: "Wyślij wiadomość" }).click();
    await karta.waitForFunction(() => document.querySelector("[data-komunikat]").classList.contains("komunikat--blad"));
  };
  odpowiedz = { status: 429, body: '{"detail":"Zbyt wiele prób z tego adresu. Spróbuj za 15 minut."}' };
  await wyslijPonownie();
  wymagaj((await komunikat.textContent()).includes("Zbyt wiele prób"), "429: komunikat serwera");
  odpowiedz = { status: 422, body: '{"detail":"Podaj poprawny adres e-mail."}' };
  await wyslijPonownie();
  wymagaj((await komunikat.textContent()).includes("Podaj poprawny adres e-mail"), "422: komunikat walidacji serwera");
  odpowiedz = "siec";
  await wyslijPonownie();
  wymagaj((await komunikat.textContent()).includes("support@danaco-nexus.pl"), "błąd sieci: komunikat z adresem poczty");
  console.log("formularz: wszystkie warunki spełnione");
} finally {
  await przegladarka.close();
}
