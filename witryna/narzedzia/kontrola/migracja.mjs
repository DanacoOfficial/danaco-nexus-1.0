// Bramka SEO migracji: czy przełączenie domeny nie zgubi adresu z mapy witryny aplikacji.
//
//   node narzedzia/kontrola/migracja.mjs <katalog dist albo strona wersji>
//
// Sprawdza (audyt SEO 28.09.2026, pkt 14 listy kontrolnej publikacji):
//  1. każdy adres z mapy witryny aplikacji (src/dane/adresy-produkcji.json) ma w wersji plik albo
//     jedno przekierowanie 301 na stronę, która w wersji istnieje (bez łańcuchów);
//  2. żadna strona z mapy witryny wersji nie ma „noindex”;
//  3. adres kanoniczny każdej strony z mapy wskazuje ją samą.
// Kod wyjścia 1 przy którymkolwiek błędzie — wersja bez katalogu narzędzi nie przejdzie.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KORZEN = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const strona = resolve(process.argv[2] ?? join(KORZEN, "dist"));
const { adresy, aplikacja } = JSON.parse(readFileSync(join(KORZEN, "src/dane/adresy-produkcji.json"), "utf8"));
const { przekierowania } = JSON.parse(readFileSync(join(KORZEN, "src/dane/przekierowania.json"), "utf8"));
const { adres: ADRES } = JSON.parse(readFileSync(join(KORZEN, "src/dane/witryna.json"), "utf8"));

const reguly = new Map(przekierowania.map(({ z, do: cel }) => [z, cel.split("#")[0]]));

/** Plik HTML strony pod ścieżką (tak jak try_files {path} {path}.html w Caddy wersji). */
function plik(sciezka) {
  const kandydaci = sciezka === "/" ? ["index.html"] : [`${sciezka.slice(1)}.html`, `${sciezka.slice(1)}/index.html`];
  return kandydaci.map((k) => join(strona, k)).find((p) => existsSync(p)) ?? null;
}

const bledy = [];
for (const sciezka of adresy) {
  if (aplikacja.includes(sciezka)) continue;
  if (plik(sciezka)) continue;
  const cel = reguly.get(sciezka);
  if (!cel) bledy.push(`${sciezka}: brak strony i przekierowania`);
  else if (reguly.has(cel)) bledy.push(`${sciezka}: łańcuch przekierowań (${sciezka} → ${cel} → ${reguly.get(cel)})`);
  else if (!plik(cel)) bledy.push(`${sciezka}: przekierowanie na ${cel}, a tej strony nie ma w wersji`);
}

const mapa = join(strona, "sitemap.xml");
if (!existsSync(mapa)) bledy.push("brak sitemap.xml w wersji");
else {
  for (const [, adres] of readFileSync(mapa, "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const sciezka = adres.slice(ADRES.length) || "/";
    const html = plik(sciezka);
    if (!html) {
      bledy.push(`${sciezka}: jest w mapie witryny, a nie ma pliku`);
      continue;
    }
    const tresc = readFileSync(html, "utf8");
    if (/<meta name="robots" content="[^"]*noindex/.test(tresc)) bledy.push(`${sciezka}: w mapie witryny z „noindex”`);
    const kanoniczny = tresc.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    if (kanoniczny !== adres) bledy.push(`${sciezka}: kanoniczny ${kanoniczny ?? "brak"} zamiast ${adres}`);
  }
}

if (bledy.length) {
  console.error(`Bramka migracji: ${bledy.length} błędów\n- ${bledy.join("\n- ")}`);
  process.exit(1);
}
console.log(`Bramka migracji: ${adresy.length} adresów aplikacji ma cel, mapa wersji bez „noindex” i z właściwymi kanonicznymi.`);
