// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/cloud/editing-image-cloud.tsx
// Responsibility:   Implements editing-image-cloud.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Edycja obrazu PNG i JPEG z Chmury: zapis nadpisaniem pliku (`PUT /api/cloud/file?path=`, bajty, If-Match).
// „Popraw z Nexusem” nie jest tu dostępne: gumka wymaga pliku rozmowy (`file_id`), a plik z chmury
// go nie ma, dopóki nie zostanie wysłany do rozmowy.

import { useCallback } from "react";
import { apiFetch, ApiError } from "../../api";
import { EdytorObrazu, KonfliktZapisu } from "../../components/preview/editor-image";
import { mimeDlaNazwy, sha256Hex } from "../../components/preview/sources";
import { qs } from "../_office/http";
import { downloadUrl, type CloudEntry } from "./api";

/** Obrazy, które edytor zapisuje bez utraty formatu pliku. */
export function czyObrazEdytowalny(entry: Pick<CloudEntry, "type" | "mime" | "name">): boolean {
  if (entry.type !== "file") return false;
  const mime = (entry.mime ?? "").toLowerCase();
  if (mime === "image/png" || mime === "image/jpeg") return true;
  return !mime.startsWith("image/") && /\.(png|jpe?g)$/i.test(entry.name);
}

async function odczytajBlad(odpowiedz: Response): Promise<string> {
  try {
    const dane = await odpowiedz.json();
    if (typeof dane?.detail === "string") return dane.detail;
  } catch {
    /* odpowiedź bez treści JSON */
  }
  return `Nie udało się zapisać obrazu (kod ${odpowiedz.status}).`;
}

/** Wczytuje obraz razem ze znacznikiem wersji (ETag z chmury, a bez niego skrót treści). */
export async function wczytajObrazChmury(path: string): Promise<{ blob: Blob; etag: string }> {
  let odpowiedz: Response;
  try {
    odpowiedz = await apiFetch(downloadUrl(path, true));
  } catch {
    throw new ApiError(0, "Brak połączenia z serwerem.");
  }
  if (!odpowiedz.ok) throw new ApiError(odpowiedz.status, await odczytajBlad(odpowiedz));
  const blob = await odpowiedz.blob();
  const etag = odpowiedz.headers.get("ETag") || (await sha256Hex(await blob.arrayBuffer()));
  return { blob, etag };
}

/** Nadpisuje obraz w chmurze; 412 zgłasza jako `KonfliktZapisu` z aktualnym znacznikiem. */
export async function zapiszObrazChmury(path: string, blob: Blob, etag: string): Promise<{ etag: string }> {
  const bajty = await blob.arrayBuffer();
  let odpowiedz: Response;
  try {
    odpowiedz = await apiFetch(`/api/cloud/file${qs({ path })}`, {
      method: "PUT",
      headers: { "Content-Type": "application/octet-stream", "If-Match": etag },
      body: bajty,
    });
  } catch {
    throw new ApiError(0, "Brak połączenia z serwerem.");
  }
  if (odpowiedz.status === 412) {
    let dane: { etag?: unknown; sha256?: unknown } = {};
    try {
      dane = await odpowiedz.json();
    } catch {
      /* konflikt bez treści */
    }
    const aktualny = String(dane.etag || odpowiedz.headers.get("ETag") || dane.sha256 || "");
    throw new KonfliktZapisu(aktualny);
  }
  if (!odpowiedz.ok) throw new ApiError(odpowiedz.status, await odczytajBlad(odpowiedz));
  return { etag: odpowiedz.headers.get("ETag") || (await sha256Hex(bajty)) };
}

export default function EdycjaObrazuChmury({
  entry,
  naZamknij,
  naZapisano,
}: {
  entry: CloudEntry;
  naZamknij: () => void;
  naZapisano?: () => void;
}) {
  const wczytaj = useCallback(() => wczytajObrazChmury(entry.path), [entry.path]);
  const zapisz = useCallback(
    async (blob: Blob, etag: string) => {
      const wynik = await zapiszObrazChmury(entry.path, blob, etag);
      naZapisano?.();
      return wynik;
    },
    [entry.path, naZapisano],
  );
  const mime = mimeDlaNazwy(entry.name, entry.mime ?? "");
  return <EdytorObrazu nazwa={entry.name} mime={mime} wczytaj={wczytaj} zapisz={zapisz} naZamknij={naZamknij} />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
