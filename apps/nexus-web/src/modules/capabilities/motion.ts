// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/capabilities/motion.ts
// Responsibility:   Implements motion.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przypisanie nagrań z pakietu ruchu (motion/states) do narzędzi agenta.
//
// Rodzina „praca agenta według narzędzia” z motion/states/README.md powstała dokładnie
// po to, żeby pokazywać, co robi dane narzędzie. Tu jest miejsce, w którym nagranie
// spotyka się z narzędziem; katalog ścieżek generuje frontend/scripts/assets.py.

import { STANY } from "../../media/catalog";

/** Identyfikator nagrania stanu — typ pilnuje, żeby przypisanie nie wskazywało na nieistniejące ujęcie. */
type IdStanu = (typeof STANY)[number]["id"];

/** Narzędzie → identyfikator nagrania w `STANY`. */
const PRZYPISANIE: Record<string, IdStanu> = {
  extract_text: "czytanie",
  view_pages: "czytanie",
  check_grammar: "czytanie",
  index_documents: "wiedza",
  search_documents: "wiedza",
  knowledge_save: "wiedza",
  knowledge_read: "wiedza",
  knowledge_notes: "wiedza",
  web_search: "wycieczka",
  web_fetch_page: "wycieczka",
  scholar_search: "wycieczka",
  scholar_paper: "wycieczka",
  mail_draft: "automatyzacja",
  mail_send: "automatyzacja",
  calendar_create: "automatyzacja",
  calendar_update: "automatyzacja",
  cloud_save: "synchronizacja",
  cloud_import: "synchronizacja",
  cloud_browse: "synchronizacja",
  create_archive: "przesylanie",
  extract_archive: "przesylanie",
  site_publish: "sukces",
  pc_screenshot: "podglad-pliku",
  inspect_files: "podglad-pliku",
  mail_list: "widoki",
  mail_read: "widoki",
  mail_search: "widoki",
  calendar_list: "widoki",
  site_list: "widoki",
  site_read_file: "widoki",
  site_write_file: "przesylanie",
  site_import_file: "przesylanie",
  site_save_version: "przypiecie",
  pc_info: "polaczenie",
  pc_find_files: "podglad-pliku",
  pc_read_file: "podglad-pliku",
  pc_powershell: "automatyzacja",
  app_templates: "widoki",
  app_from_template: "przesylanie",
  site_vendor_assets: "przesylanie",
  // Domknięcie wykazu: bez wpisu karta narzędzia pokazywała sam znak na szarym tle,
  // więc trzydzieści dwie pozycje wyglądały na niedokończone. Nagrania są te same,
  // co dla sąsiednich narzędzi z tej samej rodziny — nie przybyło ani jednego pliku.
  icon_find: "ilustracja",
  ask_user_selection: "podglad-pliku",
  asset_library: "szuflada",
  asset_to_site: "szuflada",
  browser_open: "wycieczka",
  browser_click: "wycieczka",
  browser_type: "wycieczka",
  browser_scroll: "wycieczka",
  browser_back: "wycieczka",
  site_kit_catalog: "widoki",
  site_delete_file: "szuflada",
  site_unpublish: "ostrzezenie",
  calendar_delete: "ostrzezenie",
  server_programs: "widoki",
  program_instrukcja: "czytanie",
  run_program: "automatyzacja",
  // Możliwości, które agent wykonuje sam programami serwera (frontend/scripts/tools.py,
  // MOZLIWOSCI_PROGRAMOW) — w katalogu stoją obok narzędzi i mają te same ujęcia.
  "program-grafika-wektorowa": "ilustracja",
  "program-obraz-z-opisu": "ilustracja",
  "program-diagram": "ilustracja",
  "program-druk": "czytanie",
  "program-zdjecie-korekta": "odnawianie",
  "program-zdjecie-tlo": "tlo",
  "program-zdjecie-powieksz": "powiekszanie",
  "program-zdjecie-twarze": "odnawianie",
  "program-zdjecie-koloryzacja": "odnawianie",
  "program-ocr": "ocr",
  "program-pdf": "szuflada",
  "program-dokument": "czytanie",
  "program-sklad": "czytanie",
  "program-tlumaczenie": "czytanie",
  "program-film": "ilustracja",
  "program-muzyka": "transkrypcja",
  "program-lektor": "transkrypcja",
  "program-transkrypcja": "transkrypcja",
  "program-nagranie": "transkrypcja",
  "program-sciezki": "transkrypcja",
  "program-strona-audyt": "widoki",
  "program-strona-zrzut": "podglad-pliku",
  "program-strona-odchudzanie": "przesylanie",
  "program-kod-kontrola": "automatyzacja",
  "program-strona-budowa": "przesylanie",
};

const PO_ID = new Map<IdStanu, (typeof STANY)[number]>(STANY.map((nagranie) => [nagranie.id, nagranie]));

/** Nagranie pokazujące pracę danego narzędzia albo `null`, gdy takiego nie nagrano. */
export function nagranieNarzedzia(idNarzedzia: string): { mp4?: string; webm?: string } | null {
  const nazwa = PRZYPISANIE[idNarzedzia];
  if (!nazwa) return null;
  return PO_ID.get(nazwa)?.zrodla ?? null;
}

/** Rodzina „praca agenta według narzędzia”: jedyne animacje, które pasują do karty kroku. */
const RODZINA_NARZEDZI = new Set<string>(
  STANY.filter((nagranie) => nagranie.rodzina === "praca agenta").map((nagranie) => nagranie.id),
);

/**
 * Animacja karty kroku dla narzędzia albo `null`. Przypisanie może wskazywać stan czy przejście
 * widoku (np. „widoki”, „szuflada”) — w katalogu „Możliwości” to ilustracja, ale w karcie kroku
 * byłaby planszą z cudzym interfejsem, więc karta pokazuje wtedy sam wiersz kroku.
 */
export function animacjaNarzedzia(idNarzedzia: string): IdStanu | null {
  const nazwa = PRZYPISANIE[idNarzedzia];
  return nazwa && RODZINA_NARZEDZI.has(nazwa) ? nazwa : null;
}

/**
 * Programy serwera, po które agent sięga przez `run_program`, według rodzaju pracy. Karta kroku
 * `run_program` gra animację uruchomionego programu, a nie ogólną „automatyzację” — generowanie
 * obrazu wygląda wtedy jak generowanie obrazu. Klucz to początek nazwy polecenia.
 */
const PROGRAMY_ANIMACJI: [string, IdStanu][] = [
  ["sd-cpp", "ilustracja"],
  ["diffusers-cli", "ilustracja"],
  ["comfyui", "ilustracja"],
  ["inkscape", "ilustracja"],
  ["potrace", "ilustracja"],
  ["scribus", "ilustracja"],
  ["blender", "ilustracja"],
  ["d2", "ilustracja"],
  ["mmdc", "ilustracja"],
  ["drawio", "ilustracja"],
  ["ffmpeg", "ilustracja"],
  ["melt", "ilustracja"],
  ["hyperframes", "ilustracja"],
  ["remotion", "ilustracja"],
  ["rembg", "tlo"],
  ["realesrgan", "powiekszanie"],
  ["tesseract", "ocr"],
  ["easyocr", "ocr"],
  ["rapidocr", "ocr"],
  ["whisperx", "transkrypcja"],
  ["demucs", "transkrypcja"],
  ["deep-filter", "transkrypcja"],
  ["auto-editor", "transkrypcja"],
  ["sox", "transkrypcja"],
  ["acestep-", "transkrypcja"],
  ["piper", "transkrypcja"],
  ["kokoro", "transkrypcja"],
  ["darktable-cli", "odnawianie"],
  ["rawtherapee-cli", "odnawianie"],
  ["gmic", "odnawianie"],
  ["magick", "odnawianie"],
  ["pandoc", "czytanie"],
  ["libreoffice", "czytanie"],
  ["soffice", "czytanie"],
  ["typst", "czytanie"],
  ["weasyprint", "czytanie"],
  ["qpdf", "czytanie"],
  ["pdfcpu", "czytanie"],
  ["mutool", "czytanie"],
];

/**
 * Środowiska Pythona i katalogi programów bez własnego polecenia: o rodzaju pracy mówi ścieżka
 * (`$DANACO_NEXUS_1_PROGRAMS_DIR/<dziedzina>/…/srodowisko/bin/python`) albo nazwa z indeksu (`python (dzwiek)`).
 */
const SCIEZKI_ANIMACJI: [RegExp, IdStanu][] = [
  [/\/images\/rembg\/|^python \(rembg\)/, "tlo"],
  [/\/audio\/|^python \((muzyka-|stable-audio|lektor-|dzwiek|glos|mowa)/, "transkrypcja"],
  [/\/images\/(twarze|python-obrazy)\/|^python \((twarze|obrazy)\)/, "odnawianie"],
  [/\/(comfyui)\//, "ilustracja"],
];

/** Animacja karty kroku: dla `run_program` według uruchomionego programu, inaczej według narzędzia. */
export function animacjaKroku(idNarzedzia: string, program?: string): IdStanu | null {
  if (idNarzedzia === "run_program" && program) {
    const wedlugSciezki = SCIEZKI_ANIMACJI.find(([wzor]) => wzor.test(program));
    if (wedlugSciezki && RODZINA_NARZEDZI.has(wedlugSciezki[1])) return wedlugSciezki[1];
    const nazwa = program.split("/").pop() ?? program;
    const trafienie = PROGRAMY_ANIMACJI.find(([poczatek]) => nazwa.startsWith(poczatek));
    if (trafienie && RODZINA_NARZEDZI.has(trafienie[1])) return trafienie[1];
  }
  return animacjaNarzedzia(idNarzedzia);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
