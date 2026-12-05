// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/files-to-conversations.ts
// Responsibility:   Implements files-to-conversations.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przekazanie plików z modułu Pliki do rozmowy bez ponownego wgrania (11.7). Kontrakt z modułem Pliki:
// anulowalne zdarzenie okna (odbiorca woła preventDefault) i typ danych przeciągania.

import type { FileInfo } from "../api";
import { TYP_PRZECIAGANIA_CHMURY } from "../modules/cloud/api";

export const ZDARZENIE_PLIKI_DO_ROZMOWY = "nexus:pliki-do-rozmowy";
export const TYP_PRZECIAGANIA_PLIKU = "application/x-nexus-plik";

export interface PlikDoRozmowy {
  id: string;
  nazwa: string;
  mime: string;
}

/** Plik z Plików jako załącznik wiadomości; rozmiar nieznany (0) – pole wiadomości pokazuje „z Plików”. */
export function jakoZalacznik(plik: PlikDoRozmowy): FileInfo {
  return { id: plik.id, name: plik.nazwa, mime: plik.mime || "application/octet-stream", size: 0 };
}

/** Pliki ze zdarzenia `nexus:pliki-do-rozmowy`; null, gdy szczegóły nie pasują do kontraktu. */
export function zZdarzenia(zdarzenie: Event): FileInfo[] | null {
  const pliki = (zdarzenie as CustomEvent<{ pliki?: unknown }>).detail?.pliki;
  if (!Array.isArray(pliki)) return null;
  const poprawne = pliki.filter(
    (p): p is PlikDoRozmowy => typeof p?.id === "string" && p.id !== "" && typeof p.nazwa === "string" && typeof p.mime === "string",
  );
  return poprawne.length ? poprawne.map(jakoZalacznik) : null;
}

/**
 * Pliki upuszczone z modułu Pliki: `ids` to całe zaznaczenie, nazwy pozostałych plików niesie
 * `text/plain` (po przecinku, w tej samej kolejności). Null, gdy przeciągane nie jest plikiem z Plików.
 */
export function zPrzeciagania(dane: DataTransfer): FileInfo[] | null {
  const surowe = dane.getData(TYP_PRZECIAGANIA_PLIKU);
  if (!surowe) return null;
  try {
    const wpis = JSON.parse(surowe) as { id?: unknown; nazwa?: unknown; mime?: unknown; ids?: unknown };
    if (typeof wpis.id !== "string" || typeof wpis.nazwa !== "string") return null;
    const ids = Array.isArray(wpis.ids) ? wpis.ids.filter((id): id is string => typeof id === "string" && id !== "") : [wpis.id];
    const nazwy = dane.getData("text/plain").split(",").map((n) => n.trim());
    const mime = typeof wpis.mime === "string" ? wpis.mime : "";
    return ids.map((id, i) =>
      jakoZalacznik(
        id === wpis.id
          ? { id, nazwa: wpis.nazwa as string, mime }
          : { id, nazwa: nazwy.length === ids.length && nazwy[i] ? nazwy[i] : "Plik z Plików", mime: "" },
      ),
    );
  } catch {
    return null;
  }
}

/** Ścieżki przeciągnięte z listy Chmury (`{"paths": [...]}`); null, gdy przeciągane nie pochodzi z Chmury. */
export function zPrzeciaganiaChmury(dane: DataTransfer): string[] | null {
  const surowe = dane.getData(TYP_PRZECIAGANIA_CHMURY);
  if (!surowe) return null;
  try {
    const sciezki = (JSON.parse(surowe) as { paths?: unknown }).paths;
    if (!Array.isArray(sciezki)) return null;
    const poprawne = sciezki.filter((s): s is string => typeof s === "string" && s !== "");
    return poprawne.length ? poprawne : null;
  } catch {
    return null;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
