// Archiwum dokumentów prawnych: dla każdej wersji z wykazu (frontend/src/portal/archiwum-prawne.json)
// ostatnie brzmienie regulaminu, polityki prywatności i informacji o plikach cookie z historii gita
// jako plik frontend/public/prawne/<dokument>-<wersja>.json — portal pokazuje go pod ?wersja=.
//
//   node tools/dokumenty/archiwum.mjs            — zapisuje pliki archiwum
//   node tools/dokumenty/archiwum.mjs --sprawdz  — kod 1, gdy plik archiwum odstaje od historii
//
// Tekst pochodzi z zatwierdzonego commitu, a nie z drzewa roboczego: archiwum pokazuje to, co było
// opublikowane. Plik prawny nie ma importów, więc wczytuje się go w izolacji, tak jak witryna.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const KORZEN = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PLIK = "frontend/src/portal/tresc-prawna.ts";
const WYKAZ = resolve(KORZEN, "frontend/src/portal/archiwum-prawne.json");
const KATALOG = resolve(KORZEN, "frontend/public/prawne");
const EKSPORTY = { regulamin: "REGULAMIN", prywatnosc: "POLITYKA_PRYWATNOSCI", cookies: "COOKIES" };
const sprawdz = process.argv.includes("--sprawdz");

const git = (...argumenty) => execFileSync("git", ["-C", KORZEN, ...argumenty], { encoding: "utf8" });

const wykaz = JSON.parse(readFileSync(WYKAZ, "utf8"));
mkdirSync(KATALOG, { recursive: true });
const robocze = mkdtempSync(join(tmpdir(), "archiwum-prawne-"));
let bledy = 0;
try {
  for (const pozycja of wykaz.wersje) {
    const plik = join(robocze, `tresc-prawna-${pozycja.wersja}.ts`);
    writeFileSync(plik, git("show", `${pozycja.commit}:${PLIK}`));
    // Node 24+ uruchamia TypeScript bez kompilacji (usuwanie typów); plik ma same stałe i interfejsy.
    const modul = await import(pathToFileURL(plik).href);
    const data = git("log", "-1", "--format=%cs", pozycja.commit).trim();
    for (const kod of pozycja.dokumenty) {
      const dokument = modul[EKSPORTY[kod]];
      // Commit z wykazu musi mieć właśnie tę wersję i datę — inaczej archiwum pokazałoby inny tekst.
      if (!dokument || dokument.wersja !== pozycja.wersja || dokument.obowiazujeOd !== pozycja.od) {
        console.error(
          `${kod} ${pozycja.wersja}: commit ${pozycja.commit} ma wersję ${dokument?.wersja} od ${dokument?.obowiazujeOd}`,
        );
        bledy += 1;
        continue;
      }
      const tresc =
        JSON.stringify(
          {
            opis: "Wersja archiwalna — ostatnie brzmienie tej wersji. Wygenerowano poleceniem node tools/dokumenty/archiwum.mjs; nie edytować.",
            dokument: kod,
            tytul: dokument.tytul,
            wersja: pozycja.wersja,
            od: pozycja.od,
            do: pozycja.do,
            zrodlo: { plik: PLIK, commit: pozycja.commit, data },
            sekcje: dokument.sekcje.map(({ id, tytul, tresc: markdown }) => ({ id, tytul, tresc: markdown })),
          },
          null,
          2,
        ) + "\n";
      const cel = join(KATALOG, `${kod}-${pozycja.wersja}.json`);
      if (sprawdz) {
        if (!existsSync(cel) || readFileSync(cel, "utf8") !== tresc) {
          console.error(`odstaje od historii: ${cel}`);
          bledy += 1;
        }
      } else {
        writeFileSync(cel, tresc);
        console.log(`zapisano prawne/${kod}-${pozycja.wersja}.json (${dokument.sekcje.length} rozdz., commit ${pozycja.commit})`);
      }
    }
  }
} finally {
  rmSync(robocze, { recursive: true, force: true });
}
if (sprawdz && !bledy) console.log("archiwum zgodne z historią");
process.exit(bledy ? 1 : 0);
