// Składa plik Caddy wersji: szablon wydania/caddy/witryna.szablon.caddy + przekierowania 301
// z src/dane/przekierowania.json.
//
//   node narzedzia/caddy.mjs <plik wynikowy>
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KORZEN = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cel = process.argv[2];
if (!cel) throw new Error("Podaj plik wynikowy: node narzedzia/caddy.mjs <plik>");

const szablon = readFileSync(resolve(KORZEN, "wydania/caddy/witryna.szablon.caddy"), "utf8");
const { przekierowania } = JSON.parse(readFileSync(resolve(KORZEN, "src/dane/przekierowania.json"), "utf8"));

const SCIEZKA = /^\/[a-z0-9/_-]*$/;
const CEL = /^\/[a-z0-9/_-]*(#[a-z0-9-]+)?$/;
const reguly = przekierowania.map(({ z, do: doAdresu }) => {
  if (!SCIEZKA.test(z) || !CEL.test(doAdresu)) throw new Error(`Niepoprawne przekierowanie: ${z} → ${doAdresu}`);
  // Dopasowanie dokładne ścieżki (bez podrzędnych), razem z wariantem z ukośnikiem na końcu.
  // Zapytanie jedzie dalej ({?query} — ze znakiem „?” tylko wtedy, gdy jest) i stoi przed kotwicą.
  // Bez tego przekierowanie gubiło parametry kampanii utm_* (audyt SEO 28.09.2026, pkt 8 listy
  // kontrolnej publikacji; audyt kompleksowy, raport 04, ustalenie 13).
  const [sciezkaCelu, kotwica] = doAdresu.split("#");
  const cel = `${sciezkaCelu}{?query}${kotwica ? `#${kotwica}` : ""}`;
  return `redir ${z} ${cel} 301\nredir ${z}/ ${cel} 301`;
});
if (!szablon.includes("#PRZEKIEROWANIA#")) throw new Error("Szablon bez znacznika #PRZEKIEROWANIA#");
// Na domenie ze ścieżkami aplikacji fragment stoi wewnątrz handle, a tam handle_errors jest
// niedozwolone (próba etapu 4 na przedsionku, 28.09.2026).
if (/^\s*handle_errors\b/m.test(szablon)) throw new Error("Szablon z handle_errors nie zadziała wewnątrz handle");
const wynik = `# Wygenerowano poleceniem node narzedzia/caddy.mjs — nie edytować ręcznie.\n${szablon.replace("#PRZEKIEROWANIA#", reguly.join("\n"))}`;
writeFileSync(cel, wynik);
console.log(`Caddy: ${przekierowania.length} przekierowań → ${cel}`);
