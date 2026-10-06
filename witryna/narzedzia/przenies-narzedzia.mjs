// Przenosi katalog narzędzi agenta (dziedziny, nazwy, opisy, przykłady) i liczby z rejestru aplikacji
// do src/dane/narzedzia.json — źródło strony /portal/narzedzia i liczby programów na stronach witryny.
//
//   node narzedzia/przenies-narzedzia.mjs [--repozytorium /danaco-projects/danaco-nexus-1.0/nexus/kod] [--ref main]
//
// Źródłem jest plik frontend/src/dane/narzedzia.ts z zatwierdzonej wersji (domyślnie gałąź main),
// a nie z drzewa roboczego — tak jak treści prawne (narzedzia/przenies-tresc-prawna.mjs). Adres
// /portal/narzedzia zostaje ten sam co w aplikacji, więc przełączenie domeny nie gubi strony
// z mapy witryny (audyt SEO 28.09.2026, pkt 5 listy kontrolnej publikacji).
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const KORZEN = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCIEZKA = "frontend/src/dane/narzedzia.ts";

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

const katalog = mkdtempSync(join(tmpdir(), "narzedzia-"));
try {
  const plik = join(katalog, "narzedzia.ts");
  writeFileSync(plik, tresc);
  // Node 24+ uruchamia TypeScript bez kompilacji (usuwanie typów); plik ma same stałe i typy.
  const modul = await import(pathToFileURL(plik).href);
  const dziedziny = modul.DZIEDZINY.map(({ id, tytul, opis, narzedzia }) => ({
    id,
    tytul,
    opis,
    narzedzia: narzedzia.map(({ id: idNarzedzia, nazwa, opis: opisNarzedzia, przyklad }) => ({
      id: idNarzedzia,
      nazwa,
      opis: opisNarzedzia,
      przyklad,
    })),
  }));
  const wynik = {
    opis: "Wygenerowano poleceniem node narzedzia/przenies-narzedzia.mjs. Nie edytować ręcznie — katalog zmienia się w aplikacji.",
    zrodlo: { repozytorium: "DanacoGroup/danaco-nexus", plik: SCIEZKA, ref, commit, dataZmiany },
    liczbaNarzedzi: modul.LICZBA_NARZEDZI,
    liczbaProgramow: modul.LICZBA_PROGRAMOW,
    dziedziny,
  };
  writeFileSync(resolve(KORZEN, "src/dane/narzedzia.json"), JSON.stringify(wynik, null, 2) + "\n");
  console.log(
    `Narzędzia z ${ref} @ ${commit}: ${wynik.liczbaNarzedzi} pozycji w ${dziedziny.length} dziedzinach, ${wynik.liczbaProgramow} programów`,
  );

  // Zastosowania (strona /zastosowania): osiem sytuacji z poleceniem i wynikiem, narzędzia po polsku.
  const SCIEZKA_ZASTOSOWAN = "frontend/src/dane/zastosowania.ts";
  const plikZastosowan = join(katalog, "zastosowania.ts");
  writeFileSync(plikZastosowan, git("show", `${ref}:${SCIEZKA_ZASTOSOWAN}`));
  const { ZASTOSOWANIA } = await import(pathToFileURL(plikZastosowan).href);
  const nazwy = new Map(dziedziny.flatMap((d) => d.narzedzia.map((n) => [n.id, n.nazwa])));
  const zastosowania = {
    opis: "Wygenerowano poleceniem node narzedzia/przenies-narzedzia.mjs. Nie edytować ręcznie — zastosowania zmieniają się w aplikacji.",
    zrodlo: { repozytorium: "DanacoGroup/danaco-nexus", plik: SCIEZKA_ZASTOSOWAN, ref, commit },
    zastosowania: ZASTOSOWANIA.map(({ id, tytul, dlaKogo, problem, polecenie, wynik: rezultat, narzedzia }) => ({
      id,
      tytul,
      dlaKogo,
      problem,
      polecenie,
      wynik: rezultat,
      narzedzia: narzedzia.map((n) => nazwy.get(n) ?? n),
    })),
  };
  writeFileSync(resolve(KORZEN, "src/dane/zastosowania.json"), JSON.stringify(zastosowania, null, 2) + "\n");
  console.log(`Zastosowania: ${zastosowania.zastosowania.length}`);
} finally {
  rmSync(katalog, { recursive: true, force: true });
}
