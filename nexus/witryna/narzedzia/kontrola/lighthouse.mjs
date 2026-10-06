// Podsumowanie raportów Lighthouse: mediana ocen i miar z kilku przebiegów na stronę i profil.
//
//   node narzedzia/kontrola/lighthouse.mjs <katalog z raportami *.json> [plik wynikowy.json]
//
// Nazwy raportów: <strona>--<profil>--<nr>.json (profil: telefon albo komputer).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [katalog, plik] = process.argv.slice(2);
const grupy = new Map();
for (const nazwa of readdirSync(katalog).filter((n) => n.endsWith(".json")).sort()) {
  const [strona, profil] = nazwa.replace(/\.json$/, "").split("--");
  const raport = JSON.parse(readFileSync(join(katalog, nazwa), "utf8"));
  const klucz = `${strona}--${profil}`;
  if (!grupy.has(klucz)) grupy.set(klucz, { strona, profil, przebiegi: [] });
  grupy.get(klucz).przebiegi.push({
    wydajnosc: raport.categories.performance?.score,
    dostepnosc: raport.categories.accessibility?.score,
    praktyki: raport.categories["best-practices"]?.score,
    seo: raport.categories.seo?.score,
    lcp: raport.audits["largest-contentful-paint"]?.numericValue,
    cls: raport.audits["cumulative-layout-shift"]?.numericValue,
    tbt: raport.audits["total-blocking-time"]?.numericValue,
    fcp: raport.audits["first-contentful-paint"]?.numericValue,
    nieudane: Object.values(raport.audits).filter((a) => a.score !== null && a.score < 1 && ["binary", "numeric"].includes(a.scoreDisplayMode) && (a.details?.type !== "opportunity" || a.score < 0.9)).map((a) => a.id),
  });
}
const mediana = (wartosci) => {
  const s = wartosci.filter((w) => typeof w === "number").sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : null;
};
const wynik = [...grupy.values()].map(({ strona, profil, przebiegi }) => {
  const m = (k) => mediana(przebiegi.map((p) => p[k]));
  return {
    strona, profil, przebiegow: przebiegi.length,
    wydajnosc: Math.round(m("wydajnosc") * 100), dostepnosc: Math.round(m("dostepnosc") * 100),
    praktyki: Math.round(m("praktyki") * 100), seo: Math.round(m("seo") * 100),
    lcpS: +(m("lcp") / 1000).toFixed(2), fcpS: +(m("fcp") / 1000).toFixed(2), cls: +m("cls").toFixed(3), tbtMs: Math.round(m("tbt")),
    nieudane: [...new Set(przebiegi.flatMap((p) => p.nieudane))],
  };
});
console.log("strona                         profil    n  wyd dost prak seo   LCP s  FCP s   CLS    TBT ms");
for (const w of wynik) {
  console.log(`${w.strona.padEnd(30)} ${w.profil.padEnd(9)} ${w.przebiegow}  ${String(w.wydajnosc).padStart(3)} ${String(w.dostepnosc).padStart(4)} ${String(w.praktyki).padStart(4)} ${String(w.seo).padStart(3)}  ${String(w.lcpS).padStart(5)}  ${String(w.fcpS).padStart(5)}  ${String(w.cls).padStart(5)}  ${String(w.tbtMs).padStart(6)}`);
}
if (plik) writeFileSync(plik, JSON.stringify(wynik, null, 2));
