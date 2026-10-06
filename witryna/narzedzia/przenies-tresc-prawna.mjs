// Przenosi treści prawne (polityka prywatności, regulamin, pliki cookie) z repozytorium aplikacji
// do src/dane/tresc-prawna.json — bez zmian w treści.
//
//   node narzedzia/przenies-tresc-prawna.mjs [--repozytorium /danaco-projects/danaco-nexus-1.0/nexus/kod] [--ref main]
//
// Źródłem jest plik frontend/src/portal/tresc-prawna.ts z zatwierdzonej wersji (domyślnie gałąź main),
// a nie z drzewa roboczego: w witrynie ląduje tylko tekst, który przeszedł przegląd w aplikacji.
// Dokumenty opisują zachowanie aplikacji, więc zmienia się je w aplikacji i przenosi tym poleceniem.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const KORZEN = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCIEZKA = "frontend/src/portal/tresc-prawna.ts";

function argument(nazwa, domyslna) {
  const indeks = process.argv.indexOf(nazwa);
  return indeks > -1 && process.argv[indeks + 1] ? process.argv[indeks + 1] : domyslna;
}

const repozytorium = argument("--repozytorium", "/danaco-projects/danaco-nexus-1.0/nexus/kod");
const ref = argument("--ref", "main");
const git = (...args) => execFileSync("git", ["-C", repozytorium, ...args], { encoding: "utf8" }).trim();

const commit = git("rev-parse", "--short", `${ref}`);
const dataZmiany = git("log", "-1", "--format=%cs", ref, "--", SCIEZKA);
const tresc = git("show", `${ref}:${SCIEZKA}`);

const katalog = mkdtempSync(join(tmpdir(), "tresc-prawna-"));
try {
  const plik = join(katalog, "tresc-prawna.ts");
  writeFileSync(plik, tresc);
  // Node 24+ uruchamia TypeScript bez kompilacji (usuwanie typów); plik ma same stałe i interfejsy.
  const modul = await import(pathToFileURL(plik).href);
  const dokument = (d) => ({
    tytul: d.tytul,
    opis: d.opis,
    wersja: d.wersja,
    obowiazujeOd: d.obowiazujeOd,
    sekcje: d.sekcje.map(({ id, tytul, tresc: markdown }) => ({ id, tytul, tresc: markdown })),
  });
  const wynik = {
    opis: "Wygenerowano poleceniem node narzedzia/przenies-tresc-prawna.mjs. Nie edytować ręcznie — zmiany wprowadza się w aplikacji.",
    zrodlo: { repozytorium: "DanacoGroup/danaco-nexus", plik: SCIEZKA, ref, commit, dataZmiany },
    administrator: modul.ADMINISTRATOR,
    dokumenty: {
      prywatnosc: dokument(modul.POLITYKA_PRYWATNOSCI),
      regulamin: dokument(modul.REGULAMIN),
      cookies: dokument(modul.COOKIES),
    },
  };
  writeFileSync(resolve(KORZEN, "src/dane/tresc-prawna.json"), JSON.stringify(wynik, null, 2) + "\n");
  const liczby = Object.entries(wynik.dokumenty).map(([k, d]) => `${k} ${d.wersja} (${d.sekcje.length} rozdz.)`);
  console.log(`Treści prawne z ${ref} @ ${commit}: ${liczby.join(", ")}`);
} finally {
  rmSync(katalog, { recursive: true, force: true });
}
