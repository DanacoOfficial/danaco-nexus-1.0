// Audyt dostępności axe-core (WCAG 2.0/2.1/2.2 A i AA) stron witryny w motywie ciemnym i jasnym.
//
//   node narzedzia/kontrola/axe.mjs <adres podglądu> <plik wynikowy.json>
//
// Naruszenia (violations) to błędy. Pozycje „do przeglądu” (incomplete) axe zgłasza tam, gdzie nie
// umie zmierzyć tła — tekst nad gradientem albo poświatą z pseudoelementu; zapisujemy je osobno
// z powodem (messageKey), żeby dało się je sprawdzić ręcznie.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.WITRYNA_PRZEGLADARKI ?? "/danaco/programy/web/playwright";
const { chromium } = require(process.env.PLAYWRIGHT_MODUL ?? "/danaco/programy/kod/node/lib/node_modules/playwright");
const AXE = process.env.AXE_CORE ?? "/danaco/programy/zasoby/web-biblioteki/inne/node_modules/axe-core/axe.min.js";

const [adres, plik] = process.argv.slice(2);
if (!adres || !plik) throw new Error("Użycie: axe.mjs <adres podglądu> <plik wynikowy.json>");

const STRONY = [
  "/", "/nexus", "/cennik", "/kontakt", "/portal/blog", "/portal/blog/plany-nexusa", "/portal/wiedza",
  "/portal/wiedza/jak-formulowac-polecenia", "/portal/dokumentacja", "/portal/dokumentacja/pierwsze-uruchomienie",
  "/prywatnosc", "/regulamin", "/cookies", "/nie-ma-takiej-strony",
];

const wyniki = [];
const przegladarka = await chromium.launch({ args: ["--no-sandbox"] });
try {
  for (const motyw of ["ciemny", "jasny"]) {
    for (const [szer, wys] of [[1440, 900], [390, 844]]) {
      const kontekst = await przegladarka.newContext({ viewport: { width: szer, height: wys }, locale: "pl-PL", reducedMotion: "reduce" });
      await kontekst.addInitScript(() => { try { sessionStorage.setItem("dn-ladowanie", "1"); } catch { /* brak pamięci */ } });
      const karta = await kontekst.newPage();
      for (const sciezka of STRONY) {
        await karta.goto(`${adres}${sciezka}?kadry${motyw === "jasny" ? "&jasny" : ""}`, { waitUntil: "networkidle" });
        await karta.addScriptTag({ path: AXE });
        const w = await karta.evaluate(async () => window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
          resultTypes: ["violations", "incomplete"],
        }));
        const naruszenia = w.violations.map((v) => ({ regula: v.id, wplyw: v.impact, wezly: v.nodes.map((n) => n.target.join(" ")) }));
        const doPrzegladu = w.incomplete.map((v) => ({ regula: v.id, wezly: v.nodes.map((n) => ({ cel: n.target.join(" "), powod: n.any.map((a) => a.data?.messageKey ?? a.message).filter(Boolean).join(", ") })) }));
        wyniki.push({ sciezka, motyw, szerokosc: szer, naruszenia, doPrzegladu });
        const liczba = naruszenia.reduce((s, v) => s + v.wezly.length, 0);
        console.log(`${motyw.padEnd(6)} ${String(szer).padStart(4)} ${sciezka.padEnd(44)} naruszenia: ${liczba}  do przeglądu: ${doPrzegladu.reduce((s, v) => s + v.wezly.length, 0)}`);
      }
      await kontekst.close();
    }
  }
} finally {
  await przegladarka.close();
}
writeFileSync(plik, JSON.stringify({ narzedzie: "axe-core", wyniki }, null, 2));
const bledy = wyniki.reduce((s, w) => s + w.naruszenia.reduce((t, v) => t + v.wezly.length, 0), 0);
console.log(`axe: ${wyniki.length} przebiegów, naruszeń: ${bledy}`);
process.exitCode = bledy ? 1 : 0;
