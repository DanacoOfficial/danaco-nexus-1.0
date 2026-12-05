// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/address-preview.ts
// Responsibility:   Implements address-preview.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Adresy panelu „podglad-www” dla stron własnych: rozbiór na korzeń serwera podglądu i ścieżkę
// w jego obrębie oraz tekst dołączany do rozmowy z zaznaczonego elementu.

import type { DolaczenieDoRozmowy } from "./types";

export type UrzadzeniePodgladu = "komputer" | "tablet" | "telefon";

/**
 * `podpisany`: adres z podpisem (szkic strony, projekt Kodu), który ramka może od razu załadować.
 * `projektKodu`: adres z sesją aplikacji – ramka w piaskownicy nie niesie ciasteczek, więc potrzebny jest adres z podpisem.
 */
type Zrodlo = { rodzaj: "podpisany"; korzen: string } | { rodzaj: "projektKodu"; projekt: string };

export type RozbioryAdres = Zrodlo & {
  sciezka: string;
  /** Szerokość podglądu z parametru `urzadzenie` (nie trafia do strony). */
  urzadzenie: UrzadzeniePodgladu;
};

const STRONA = /^\/api\/strony\/([^/]+)\/podglad\/([^/]+)\/(.*)$/s;
const KOD_PODPISANY = /^\/api\/kod\/podglad\/([^/]+)\/([^/]+)\/(.*)$/s;
const KOD_SESJA = /^\/api\/kod\/projekty\/([^/]+)\/podglad\/(.*)$/s;

function bezZrodla(adres: string, origin: string): string {
  const tekst = adres.trim();
  return tekst.startsWith(origin + "/") ? tekst.slice(origin.length) : tekst;
}

/** Ścieżka z zapytaniem bez parametrów podglądu (`narzedzia` dodaje sam podgląd, `urzadzenie` ustawia szerokość). */
function czystaSciezka(sciezka: string): { sciezka: string; urzadzenie: UrzadzeniePodgladu } {
  const [baza = "", hash = ""] = sciezka.split("#");
  const [czesc = "", zapytanie = ""] = baza.split("?");
  const parametry = new URLSearchParams(zapytanie);
  parametry.delete("narzedzia");
  const wybrane = parametry.get("urzadzenie");
  parametry.delete("urzadzenie");
  const reszta = parametry.toString();
  return {
    sciezka: `${czesc}${reszta ? `?${reszta}` : ""}${hash ? `#${hash}` : ""}`,
    urzadzenie: wybrane === "tablet" || wybrane === "telefon" ? wybrane : "komputer",
  };
}

/** null, gdy adres nie jest podglądem strony własnej ani projektu Kodu. */
export function rozbierzAdresPodgladu(adres: string, origin = window.location.origin): RozbioryAdres | null {
  const tekst = bezZrodla(adres, origin);
  const strona = STRONA.exec(tekst);
  if (strona) {
    return { rodzaj: "podpisany", korzen: `/api/strony/${strona[1]}/podglad/${strona[2]}/`, ...czystaSciezka(strona[3] ?? "") };
  }
  const kod = KOD_PODPISANY.exec(tekst);
  if (kod) {
    return { rodzaj: "podpisany", korzen: `/api/kod/podglad/${kod[1]}/${kod[2]}/`, ...czystaSciezka(kod[3] ?? "") };
  }
  const sesja = KOD_SESJA.exec(tekst);
  if (sesja) return { rodzaj: "projektKodu", projekt: decodeURIComponent(sesja[1] ?? ""), ...czystaSciezka(sesja[2] ?? "") };
  return null;
}

const LIMIT_HTML = 2000;

/** Tekst do pola wiadomości: opis, selektor i fragment HTML zaznaczonego elementu. */
export function tekstDolaczenia(dane: DolaczenieDoRozmowy): string {
  const wiersze = [dane.opis];
  if (dane.selektor) wiersze.push(`Selektor: \`${dane.selektor}\``);
  if (dane.html) {
    const fragment = dane.html.length > LIMIT_HTML ? `${dane.html.slice(0, LIMIT_HTML)}…` : dane.html;
    wiersze.push("```html", fragment, "```");
  }
  return wiersze.join("\n");
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
