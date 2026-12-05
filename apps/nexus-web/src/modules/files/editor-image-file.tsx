// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/files/editor-image-file.tsx
// Responsibility:   Implements editor-image-file.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Edytor obrazu PNG/JPEG dla pliku z przestrzeni konta: wczytanie surowych bajtów, zapis
// nadpisaniem z kontrolą wersji (If-Match) i zlecenie poprawy zamalowanego obszaru.
// Ładowany na żądanie (React.lazy), żeby lista plików nie niosła kodu edytora.

import { useCallback } from "react";
import { EdytorObrazu, KonfliktZapisu } from "../../components/preview/editor-image";
import { odczytaj, popraw, wczytajObraz, wyslij } from "./api";

/** Nadpisuje obraz z kontrolą wersji; 412 zamienia się w `KonfliktZapisu` z aktualnym znacznikiem. */
export async function zapiszObraz(id: string, blob: Blob, etag: string): Promise<{ etag: string }> {
  const odpowiedz = await wyslij(`/api/files/${id}/content`, {
    method: "PUT",
    headers: { "Content-Type": blob.type || "application/octet-stream", "If-Match": etag },
    body: blob,
  });
  if (odpowiedz.status === 412) {
    const dane = (await odpowiedz.json().catch(() => ({}))) as { sha256?: string };
    throw new KonfliktZapisu(dane.sha256 ? `"${dane.sha256}"` : "");
  }
  await odczytaj(odpowiedz);
  return { etag: odpowiedz.headers.get("ETag") ?? "" };
}

export interface EdytorObrazuPlikuProps {
  id: string;
  nazwa: string;
  mime: string;
  naZamknij: () => void;
  /** Plik nadpisano (nowy sha256) – lista odświeża miniaturę. */
  naZapis: (sha256: string) => void;
  /** Gumka zakończona: w przestrzeni jest nowy plik. */
  naNowyPlik: (nazwa: string) => void;
}

export default function EdytorObrazuPliku({ id, nazwa, mime, naZamknij, naZapis, naNowyPlik }: EdytorObrazuPlikuProps) {
  const wczytaj = useCallback(() => wczytajObraz(id), [id]);
  const zapisz = useCallback(
    async (blob: Blob, etag: string) => {
      const wynik = await zapiszObraz(id, blob, etag);
      naZapis(wynik.etag.replace(/"/g, ""));
      return wynik;
    },
    [id, naZapis],
  );
  const naPoprawZNexusem = useCallback(
    async ({ maska }: { maska: string; obraz: Blob }) => {
      const wynik = await popraw(id, maska);
      if (wynik.status !== "done" || !wynik.result?.files.length) {
        throw new Error(wynik.error || "Nie udało się poprawić obrazu.");
      }
      naNowyPlik(wynik.result.files[0].name);
    },
    [id, naNowyPlik],
  );
  return (
    <EdytorObrazu nazwa={nazwa} mime={mime} wczytaj={wczytaj} zapisz={zapisz} naZamknij={naZamknij} naPoprawZNexusem={naPoprawZNexusem} />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
