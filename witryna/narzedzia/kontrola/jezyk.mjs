// Strony wersji w postaci, którą czyta bramka języka aplikacji (deploy/seo/languagetool_witryny.py):
// <katalog wyjściowy>/<ścieżka strony>/index.html z treścią elementu <main> w <div id="root">.
// Witryna i portal aplikacji mają wtedy jedną bramkę LanguageTool i jeden plik wyjątków.
//
//   node narzedzia/kontrola/jezyk.mjs <katalog strony> <katalog wyjściowy>
//
// Tylko <main>: nagłówek i stopka są wspólne dla wszystkich stron, więc sprawdzałoby się je
// kilkadziesiąt razy. Kod wyjścia 1, gdy katalog nie ma stron albo strona nie ma <main> z tekstem —
// bramka języka przeszłaby wtedy na pustym tekście.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const [strona, wyjscie] = process.argv.slice(2).map((sciezka) => sciezka && resolve(sciezka));
if (!strona || !wyjscie) throw new Error("Użycie: jezyk.mjs <katalog strony> <katalog wyjściowy>");

function strony(katalog) {
  return readdirSync(katalog).flatMap((nazwa) => {
    const sciezka = join(katalog, nazwa);
    if (statSync(sciezka).isDirectory()) return strony(sciezka);
    return nazwa.endsWith(".html") ? [sciezka] : [];
  });
}

/** Treść elementu <main> (z nim samym); null, gdy strona go nie ma albo nie ma w nim tekstu. */
function trescGlowna(html) {
  const poczatek = html.search(/<main[\s>]/i);
  const koniec = html.toLowerCase().lastIndexOf("</main>");
  if (poczatek < 0 || koniec < poczatek) return null;
  const tresc = html.slice(poczatek, koniec + "</main>".length);
  const tekst = tresc.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<[^>]*>/g, "");
  return /\p{L}/u.test(tekst) ? tresc : null;
}

const pliki = strony(strona).sort();
if (pliki.length === 0) {
  console.error(`Brak stron .html w ${strona}`);
  process.exit(1);
}
const bezTresci = [];
for (const plik of pliki) {
  const sciezka = relative(strona, plik);
  const tresc = trescGlowna(readFileSync(plik, "utf8"));
  if (tresc === null) {
    bezTresci.push(sciezka);
    continue;
  }
  // Adres jak w witrynie: /cennik z cennik.html, / z index.html (katalog wyjściowy).
  const katalog = join(wyjscie, sciezka.replace(/(^|\/)index\.html$/, "").replace(/\.html$/, ""));
  mkdirSync(katalog, { recursive: true });
  writeFileSync(
    join(katalog, "index.html"),
    `<!DOCTYPE html><html lang="pl"><body><div id="root">${tresc}</div></body></html>\n`,
  );
}
if (bezTresci.length > 0) {
  console.error(`Strony bez <main> z tekstem: ${bezTresci.join(", ")}`);
  process.exit(1);
}
console.log(`strony do kontroli języka: ${pliki.length} w ${wyjscie}`);
