// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/studio-preview/channel-studio.ts
// Responsibility:   Implements channel-studio.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wymiana z API podglądu studia (api/modules/studio_preview.py): lista piaskownic, hasło i adres strumienia.

import { apiRequest } from "../../api";

/** Piaskownica studia otwarta w jednej z rozmów konta. */
export interface PiaskownicaStudia {
  rozmowa: string;
  /** Rodzaj piaskownicy (strefa brokera design-studio-<rodzaj>): graphics, 3d albo video. */
  rodzaj: string;
  /** Opis rodzaju po polsku, na przykład „grafika i strony”. */
  opis: string;
  profil: string;
  profile: string[];
}

export function kluczPiaskownicy(p: Pick<PiaskownicaStudia, "rozmowa" | "rodzaj">): string {
  return `${p.rozmowa}/${p.rodzaj}`;
}

export async function pobierzPiaskownice(): Promise<PiaskownicaStudia[]> {
  const odpowiedz = await apiRequest<{ piaskownice: PiaskownicaStudia[] }>("GET", "/api/studio/sandboxes");
  return odpowiedz.piaskownice;
}

/** Hasło VNC piaskownicy; strumień obrazu idzie osobnym WebSocketem tej samej witryny. */
export async function pobierzHaslo(p: Pick<PiaskownicaStudia, "rozmowa" | "rodzaj">): Promise<string> {
  const odpowiedz = await apiRequest<{ haslo: string }>(
    "GET",
    `/api/studio/conversations/${encodeURIComponent(p.rozmowa)}/sandboxes/${encodeURIComponent(p.rodzaj)}/access`,
  );
  return odpowiedz.haslo;
}

/** Adres WebSocketu tej samej witryny (ws:// przy http://, wss:// przy https://). */
export function adresStrumienia(
  p: Pick<PiaskownicaStudia, "rozmowa" | "rodzaj">,
  lokalizacja: Pick<Location, "protocol" | "host"> = window.location,
): string {
  const schemat = lokalizacja.protocol === "https:" ? "wss:" : "ws:";
  return `${schemat}//${lokalizacja.host}/api/studio/conversations/${encodeURIComponent(p.rozmowa)}/sandboxes/${encodeURIComponent(p.rodzaj)}/ws`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
