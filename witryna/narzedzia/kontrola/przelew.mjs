// Przewijanie w poziomie (WCAG 2.1, 1.4.10): strony z mapy witryny i strona 404 przy 320, 360 i 390 px
// w motywie ciemnym oraz przy 320 px w jasnym. Błąd: dokument szerszy niż okno.
//
//   node narzedzia/kontrola/przelew.mjs <adres podglądu> <plik wynikowy.json>
//
// axe i pa11y tego nie mierzą. Przy błędzie wypisujemy najwyżej położone w drzewie elementy, które
// wystają poza okno — to one poszerzają stronę.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.WITRYNA_PRZEGLADARKI ?? "/danaco/programy/web/playwright";
const { chromium } = require(process.env.PLAYWRIGHT_MODUL ?? "/danaco/programy/kod/node/lib/node_modules/playwright");

const [adres, plik] = process.argv.slice(2);
if (!adres || !plik) throw new Error("Użycie: przelew.mjs <adres podglądu> <plik wynikowy.json>");

const mapa = await (await fetch(`${adres}/sitemap.xml`)).text();
const STRONY = [...mapa.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)].map((m) => m[1] || "/");
STRONY.push("/nie-ma-takiej-strony");
const PRZEBIEGI = [["ciemny", 320], ["ciemny", 360], ["ciemny", 390], ["jasny", 320]];

const wyniki = [];
const przegladarka = await chromium.launch({ args: ["--no-sandbox"] });
try {
  for (const [motyw, szer] of PRZEBIEGI) {
    const kontekst = await przegladarka.newContext({ viewport: { width: szer, height: 800 }, locale: "pl-PL", reducedMotion: "reduce" });
    await kontekst.addInitScript(() => { try { sessionStorage.setItem("dn-ladowanie", "1"); } catch { /* brak pamięci */ } });
    const karta = await kontekst.newPage();
    for (const sciezka of STRONY) {
      await karta.goto(`${adres}${sciezka}?kadry${motyw === "jasny" ? "&jasny" : ""}`, { waitUntil: "networkidle" });
      const w = await karta.evaluate(() => {
        const okno = document.documentElement.clientWidth;
        const wystaje = (el) => el.getBoundingClientRect().right > okno + 1;
        const winne = [];
        for (const el of document.querySelectorAll("body *")) {
          if (!wystaje(el) || !el.getBoundingClientRect().width) continue;
          if (el.parentElement !== document.body && wystaje(el.parentElement)) continue;
          winne.push(`${el.tagName.toLowerCase()}${[...el.classList].map((k) => `.${k}`).join("")} (${Math.round(el.getBoundingClientRect().right)} px)`);
        }
        return { okno, dokument: document.documentElement.scrollWidth, winne: winne.slice(0, 5) };
      });
      const przelew = w.dokument > w.okno;
      wyniki.push({ sciezka, motyw, szerokosc: szer, dokument: w.dokument, przelew, winne: przelew ? w.winne : [] });
      if (przelew) console.log(`${motyw.padEnd(6)} ${String(szer).padStart(4)} ${sciezka.padEnd(44)} dokument ${w.dokument} px: ${w.winne.join(", ")}`);
    }
    await kontekst.close();
  }
} finally {
  await przegladarka.close();
}
writeFileSync(plik, JSON.stringify({ narzedzie: "przewijanie w poziomie", wyniki }, null, 2));
const bledy = wyniki.filter((w) => w.przelew).length;
console.log(`przewijanie w poziomie: ${wyniki.length} przebiegów (${STRONY.length} stron), z przewijaniem: ${bledy}`);
process.exitCode = bledy ? 1 : 0;
