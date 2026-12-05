// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/attachment-to-conversations.ts
// Responsibility:   Implements attachment-to-conversations.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wgranie obrazu z panelu (zrzut podglądu, wycinek elementu) jako pliku rozmowy: ten sam POST /api/files
// co przy wgrywaniu z dysku przed pierwszą wiadomością (bez rozmowy), a wynik trafia do pola wiadomości.

import { uploadFile, type FileInfo } from "../api";
import type { DolaczenieDoRozmowy } from "../components/preview-www/types";
import type { ZalacznikDoRozmowy } from "./panels/context-panels";

function dwie(n: number): string {
  return String(n).padStart(2, "0");
}

/** „zrzut-podgladu-RRRRMMDD-GGMMSS.png” – zrzut całego podglądu. */
export function nazwaZrzutuPodgladu(teraz: Date = new Date()): string {
  const data = `${teraz.getFullYear()}${dwie(teraz.getMonth() + 1)}${dwie(teraz.getDate())}`;
  const czas = `${dwie(teraz.getHours())}${dwie(teraz.getMinutes())}${dwie(teraz.getSeconds())}`;
  return `zrzut-podgladu-${data}-${czas}.png`;
}

/** „element-<skrót selektora>.png” – wycinek z jednym elementem; skrót to znaki [a-z0-9] z selektora. */
export function nazwaWycinkaElementu(selektor: string): string {
  const skrot = selektor
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return `element-${skrot || "wycinek"}.png`;
}

/** Załącznik z danych narzędzi inspekcji; undefined, gdy nie ma obrazu. */
export function zalacznikZDolaczenia(dane: DolaczenieDoRozmowy, teraz: Date = new Date()): ZalacznikDoRozmowy | undefined {
  if (!dane.zrzut) return undefined;
  return {
    nazwa: dane.selektor ? nazwaWycinkaElementu(dane.selektor) : nazwaZrzutuPodgladu(teraz),
    mime: "image/png",
    blob: dane.zrzut,
  };
}

/** Wgrywa obraz jako plik rozmowy (bez conversation_id); zwraca FileInfo z id. */
export function wgrajZalacznik(zalacznik: ZalacznikDoRozmowy): Promise<FileInfo> {
  const plik = new File([zalacznik.blob], zalacznik.nazwa, { type: zalacznik.mime });
  return uploadFile(plik, null, () => {}).promise;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
