// Podglądy PNG stron witryny w dwóch szerokościach (1440 i 390 px) — do przeglądu wersji.
//
//   node narzedzia/kontrola/podglady.mjs <adres podglądu> <katalog wyników> [--pelne]
//
// Strony z ruchem sterowanym przewijaniem fotografujemy z parametrem ?kadry (stany końcowe wejść,
// tryb dokumentacyjny prototypu) — zrzut całej strony nie przewija jej, więc bez tego sekcje
// poniżej pierwszego ekranu zostają w stanie przed wejściem. Pierwszy ekran bez ?kadry pokazuje
// stronę tak, jak widzi ją gość (ekran ładowania pominięty wpisem sesji).
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const require = createRequire(import.meta.url);
// Przeglądarki Playwright leżą w katalogu programów; zmienna sesji wskazuje pusty katalog pamięci podręcznej.
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.WITRYNA_PRZEGLADARKI ?? "/danaco/programy/web/playwright";
const { chromium } = require(process.env.PLAYWRIGHT_MODUL ?? "/danaco/programy/kod/node/lib/node_modules/playwright");

const [adres, katalog] = process.argv.slice(2);
if (!adres || !katalog) throw new Error("Użycie: podglady.mjs <adres podglądu> <katalog wyników>");
mkdirSync(katalog, { recursive: true });

const STRONY = [
  ["glowna", "/"],
  ["nexus", "/nexus"],
  ["cennik", "/cennik"],
  ["kontakt", "/kontakt"],
  ["blog", "/portal/blog"],
  ["blog-wpis", "/portal/blog/plany-nexusa"],
  ["wiedza", "/portal/wiedza"],
  ["dokumentacja-rozdzial", "/portal/dokumentacja/pierwsze-uruchomienie"],
  ["regulamin", "/regulamin"],
  ["404", "/nie-ma-takiej-strony"],
];
const SZEROKOSCI = [[1440, 900, "1440"], [390, 844, "390"]];

const przegladarka = await chromium.launch({ args: ["--no-sandbox"] });
try {
  for (const [szer, wys, etykieta] of SZEROKOSCI) {
    // Zrzut całej strony: tryb ograniczonego ruchu i ?kadry — stany końcowe, sekcja przypięta rozłożona.
    const kontekst = await przegladarka.newContext({ viewport: { width: szer, height: wys }, deviceScaleFactor: 1, locale: "pl-PL", colorScheme: "dark", reducedMotion: "reduce" });
    const ruch = await przegladarka.newContext({ viewport: { width: szer, height: wys }, deviceScaleFactor: 1, locale: "pl-PL", colorScheme: "dark", reducedMotion: "no-preference" });
    await ruch.addInitScript(() => { try { sessionStorage.setItem("dn-ladowanie", "1"); } catch { /* brak pamięci */ } });
    const kartaRuch = await ruch.newPage();
    // Ekran ładowania pokazuje się raz na sesję; wpis sesji pomija go w zrzutach.
    await kontekst.addInitScript(() => { try { sessionStorage.setItem("dn-ladowanie", "1"); } catch { /* brak pamięci */ } });
    const karta = await kontekst.newPage();
    for (const [nazwa, sciezka] of STRONY) {
      const znak = sciezka.includes("?") ? "&" : "?";
      await karta.goto(`${adres}${sciezka}${znak}kadry`, { waitUntil: "networkidle" });
      await karta.waitForTimeout(1200);
      await karta.screenshot({ path: join(katalog, `${nazwa}-${etykieta}.png`), fullPage: true });
      if (nazwa === "glowna" || nazwa === "nexus") {
        // Pierwszy ekran z pełnym ruchem, bez trybu kadrów: tak widzi stronę gość po wejściu.
        await kartaRuch.goto(`${adres}${sciezka}`, { waitUntil: "networkidle" });
        await kartaRuch.waitForTimeout(3200);
        await kartaRuch.screenshot({ path: join(katalog, `${nazwa}-${etykieta}-pierwszy-ekran.png`) });
      }
      console.log(`${nazwa}-${etykieta}`);
    }
    await kontekst.close();
    await ruch.close();
  }
  // Motyw jasny: strona główna i Nexus na komputerze.
  const jasny = await przegladarka.newContext({ viewport: { width: 1440, height: 900 }, locale: "pl-PL", colorScheme: "light", reducedMotion: "reduce" });
  await jasny.addInitScript(() => { try { sessionStorage.setItem("dn-ladowanie", "1"); } catch { /* brak pamięci */ } });
  const karta = await jasny.newPage();
  for (const [nazwa, sciezka] of [["glowna", "/"], ["nexus", "/nexus"]]) {
    await karta.goto(`${adres}${sciezka}?kadry&jasny`, { waitUntil: "networkidle" });
    await karta.waitForTimeout(1200);
    await karta.screenshot({ path: join(katalog, `${nazwa}-1440-jasny.png`), fullPage: true });
    console.log(`${nazwa}-1440-jasny`);
  }
  await jasny.close();
} finally {
  await przegladarka.close();
}
