// Bramka wersji: wewnętrzne odnośniki, kotwice, ikony, mapa witryny i cele przekierowań.
//
//   node narzedzia/kontrola/odnosniki.mjs <katalog strony>
//
// Sprawdza wyłącznie adresy tej witryny (zaczynające się od „/” albo „#”); adresy aplikacji
// i zewnętrzne sprawdza lychee w etapie 2. Kod wyjścia 1, gdy coś nie istnieje.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KORZEN = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const strona = resolve(process.argv[2] ?? "dist");
const bledy = [];

function pliki(katalog) {
  return readdirSync(katalog).flatMap((nazwa) => {
    const sciezka = join(katalog, nazwa);
    return statSync(sciezka).isDirectory() ? pliki(sciezka) : [sciezka];
  });
}

/** Plik obsługujący ścieżkę tak jak Caddy (try_files {path} {path}.html); null, gdy nie ma. */
function plikDla(sciezka) {
  const czysta = decodeURIComponent(sciezka.split(/[?#]/)[0]);
  if (czysta === "/") return join(strona, "index.html");
  const kandydaci = [join(strona, czysta), join(strona, `${czysta}.html`)];
  return kandydaci.find((k) => existsSync(k) && statSync(k).isFile()) ?? null;
}

const identyfikatory = new Map();
function idW(plik) {
  if (!identyfikatory.has(plik)) {
    const html = readFileSync(plik, "utf8");
    identyfikatory.set(plik, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return identyfikatory.get(plik);
}

// Wezwania do działania (Z24 planu SEO): ścieżki aplikacji prowadzą pod adres aplikacji z witryna.json,
// nigdy pod domenę witryny — po etapie 3 aplikacja jest na app., a domena główna to już witryna.
const { adres: ADRES_WITRYNY, aplikacja } = JSON.parse(readFileSync(join(KORZEN, "src/dane/witryna.json"), "utf8"));
const SCIEZKI_APLIKACJI = [...Object.values(aplikacja.sciezki), "/m/", "/portal/panel", "/portal/admin"];
const HOST_WITRYNY = new URL(ADRES_WITRYNY).host;
const HOST_APLIKACJI = new URL(aplikacja.adres).host;
const sciezkaAplikacji = (sciezka) =>
  SCIEZKI_APLIKACJI.some((s) => (s.endsWith("/") ? sciezka.startsWith(s) : sciezka === s || sciezka.startsWith(`${s}/`)));

const html = pliki(strona).filter((p) => p.endsWith(".html"));
let odnosnikow = 0;
for (const plik of html) {
  const tresc = readFileSync(plik, "utf8");
  const nazwa = relative(strona, plik);
  for (const [, atrybut, adres] of tresc.matchAll(/\s(href|src)="([^"]*)"/g)) {
    if (/^https?:/.test(adres)) {
      const url = new URL(adres);
      if (HOST_WITRYNY !== HOST_APLIKACJI && url.host === HOST_WITRYNY && sciezkaAplikacji(url.pathname))
        bledy.push(`${nazwa}: ${adres} — ścieżka aplikacji na domenie witryny zamiast ${aplikacja.adres}`);
      continue;
    }
    if (!adres || /^(mailto:|tel:|data:)/.test(adres)) continue;
    odnosnikow += 1;
    if (adres.startsWith("#")) {
      if (adres.length > 1 && !idW(plik).has(adres.slice(1))) bledy.push(`${nazwa}: brak kotwicy ${adres} (${atrybut})`);
      continue;
    }
    if (!adres.startsWith("/") || adres.startsWith("//")) {
      bledy.push(`${nazwa}: adres względny ${adres} — witryna używa ścieżek od korzenia`);
      continue;
    }
    if (sciezkaAplikacji(adres.split(/[?#]/)[0])) {
      bledy.push(`${nazwa}: ${adres} — ścieżka aplikacji bez adresu aplikacji (${aplikacja.adres})`);
      continue;
    }
    const cel = plikDla(adres);
    if (!cel) { bledy.push(`${nazwa}: nie ma strony ani pliku ${adres}`); continue; }
    const kotwica = adres.split("#")[1];
    if (kotwica && cel.endsWith(".html") && !idW(cel).has(kotwica)) bledy.push(`${nazwa}: ${adres} — brak kotwicy #${kotwica}`);
  }
}

// Mapa witryny: każdy adres musi prowadzić do strony tej wersji.
const mapa = readFileSync(join(strona, "sitemap.xml"), "utf8");
const adresy = [...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
for (const a of adresy) if (!plikDla(a)) bledy.push(`sitemap.xml: ${a} nie istnieje`);

// Przekierowania: cel musi istnieć, źródło nie może być stroną tej witryny (inaczej przekierowanie ją zasłoni).
const { przekierowania } = JSON.parse(readFileSync(join(KORZEN, "src/dane/przekierowania.json"), "utf8"));
for (const { z, do: doAdresu } of przekierowania) {
  const cel = plikDla(doAdresu);
  if (!cel) bledy.push(`przekierowanie ${z} → ${doAdresu}: cel nie istnieje`);
  else if (doAdresu.includes("#") && !idW(cel).has(doAdresu.split("#")[1])) bledy.push(`przekierowanie ${z} → ${doAdresu}: brak kotwicy`);
  if (plikDla(z) && z !== "/") bledy.push(`przekierowanie ${z}: pod tym adresem jest strona witryny`);
}

if (bledy.length) {
  console.error(`Bramka odnośników: ${bledy.length} błędów`);
  for (const b of bledy) console.error(`  ${b}`);
  process.exit(1);
}
console.log(`Bramka odnośników: ${html.length} stron, ${odnosnikow} odnośników, ${adresy.length} adresów mapy, ${przekierowania.length} przekierowań — bez błędów.`);
