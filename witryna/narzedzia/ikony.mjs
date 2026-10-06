// Buduje src/components/Ikony.astro: wybrane symbole z zestawu ikon marki (ui-kit/ikony/sprite.svg).
//
//   node narzedzia/ikony.mjs [ścieżka do sprite.svg]
//
// Strona wstawia zestaw raz na początku <body> i odwołuje się do ikon przez <use href="#i-nazwa">,
// tak jak prototyp strony produktu. Nowa ikona = dopisanie nazwy do listy i ponowne uruchomienie.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KORZEN = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ZRODLO = process.argv[2] ?? "/danaco-projects/danaco-nexus-1.0/nexus/kod/ui-kit/ikony/sprite.svg";

const IKONY = [
  "ai-sparkle", "arrow-left", "arrow-right", "arrow-up", "background-remove", "bell", "calendar", "chat",
  "check", "chevron-down", "chevron-right", "cloud", "cpu", "device-desktop", "device-phone", "document",
  "download", "edit", "external-link", "eye", "file-archive", "file-audio", "file-pdf", "file-spreadsheet",
  "file-video", "folder", "globe", "history", "home", "image", "image-generate", "image-upscale",
  "knowledge", "link", "list-checks", "lock", "menu", "microphone", "pause", "photo", "photo-restore",
  "plus", "read-aloud", "scan", "search", "send", "shield", "status-error", "status-success", "stop", "sync",
  "text-recognition", "theme-dark", "theme-light", "theme-system", "tool", "trip", "user", "voice-note",
];

const sprite = readFileSync(ZRODLO, "utf8");
const symbole = IKONY.map((nazwa) => {
  const wzor = new RegExp(`<symbol id="icon-${nazwa}"([^>]*)>([\\s\\S]*?)</symbol>`);
  const trafienie = sprite.match(wzor);
  if (!trafienie) throw new Error(`Brak ikony icon-${nazwa} w ${ZRODLO}`);
  return `<symbol id="i-${nazwa}"${trafienie[1]}>${trafienie[2].trim()}</symbol>`;
});

const wynik = `---
// Wygenerowano poleceniem node narzedzia/ikony.mjs z ui-kit/ikony/sprite.svg (pakiet marki). Nie edytować ręcznie.
---
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
${symbole.join("\n")}
</svg>
`;
writeFileSync(resolve(KORZEN, "src/components/Ikony.astro"), wynik);
console.log(`Ikony: ${symbole.length} symboli → src/components/Ikony.astro`);
