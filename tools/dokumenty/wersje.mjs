// Wersje i daty dokumentów prawnych dla serwera — jedno źródło: `WERSJE` w
// frontend/src/portal/tresc-prawna.ts. Serwer (poczta, rejestr zgód) czyta
// backend/nexus/portal/dokumenty_prawne.json.
//
//   node tools/dokumenty/wersje.mjs            — zapisuje plik serwera
//   node tools/dokumenty/wersje.mjs --sprawdz  — kod 1, gdy plik serwera odstaje od źródła
//
// Przy wersji zapisuje skrót treści (SHA-256 rozdziałów). Zmieniona treść pod tym samym numerem
// kończy się błędem: obowiązujący dokument zmienia się tylko przez nowy numer
// (docs/zgodnosc/TRYB-ZMIAN.md). Ten sam skrót sprawdza test portalu `wersje-dokumentow.test.ts`.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const KORZEN = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ZRODLO = resolve(KORZEN, "frontend/src/portal/tresc-prawna.ts");
const CEL = resolve(KORZEN, "backend/nexus/portal/dokumenty_prawne.json");
const sprawdz = process.argv.includes("--sprawdz");

// Node 24+ uruchamia TypeScript bez kompilacji (usuwanie typów); plik ma same stałe i interfejsy.
const modul = await import(pathToFileURL(ZRODLO).href);
const dokumenty = { regulamin: modul.REGULAMIN, prywatnosc: modul.POLITYKA_PRYWATNOSCI, cookies: modul.COOKIES };
const poprzedni = existsSync(CEL) ? JSON.parse(readFileSync(CEL, "utf8")) : {};

const wynik = {
  opis: "Wygenerowano z WERSJE w frontend/src/portal/tresc-prawna.ts poleceniem node tools/dokumenty/wersje.mjs; nie edytować.",
};
let bledy = 0;
for (const [kod, dokument] of Object.entries(dokumenty)) {
  const skrot = `sha256:${createHash("sha256").update(JSON.stringify(dokument.sekcje)).digest("hex")}`;
  const byl = poprzedni[kod];
  if (byl && byl.wersja === dokument.wersja && byl.skrot !== skrot) {
    console.error(
      `${kod} ${dokument.wersja}: treść zmieniła się bez nowego numeru wersji — nadaj nowy numer w WERSJE ` +
        "(docs/zgodnosc/TRYB-ZMIAN.md) i zarchiwizuj wersję poprzednią (tools/dokumenty/archiwum.mjs).",
    );
    bledy += 1;
  }
  wynik[kod] = { wersja: dokument.wersja, obowiazujeOd: dokument.obowiazujeOd, skrot };
}
const tresc = JSON.stringify(wynik, null, 2) + "\n";
if (sprawdz) {
  const zgodny = existsSync(CEL) && readFileSync(CEL, "utf8") === tresc;
  if (!zgodny) console.error(`odstaje od źródła: ${CEL} — uruchom node tools/dokumenty/wersje.mjs`);
  if (zgodny && !bledy) console.log("wersje dokumentów zgodne ze źródłem");
  process.exit(zgodny && !bledy ? 0 : 1);
}
if (bledy) process.exit(1);
writeFileSync(CEL, tresc);
console.log(
  `zapisano ${CEL.slice(KORZEN.length + 1)}: ` +
    Object.entries(dokumenty)
      .map(([kod, dokument]) => `${kod} ${dokument.wersja}`)
      .join(", "),
);
