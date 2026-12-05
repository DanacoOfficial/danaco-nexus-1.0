// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/without-connections.tsx
// Responsibility:   Implements without-connections.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pasek braku połączenia.
//
// Okno działa offline (powłoka jest w pamięci podręcznej), ale każde zlecenie wymaga
// serwera. Bez tego paska wysłana wiadomość po prostu nie wracała i wyglądało to na
// awarię aplikacji. Ujęcie „moment-brak-polaczenia” z pakietu ruchu było zrobione
// dokładnie na tę chwilę.

import { useEffect, useState } from "react";
import { nasluchujSieci } from "../errors";
import { NagranieStartu, ograniczonyRuch } from "../motion";

/** Czy przeglądarka widzi sieć (bez pewności, że serwer odpowiada). */
function polaczone(): boolean {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

/** Pasek nad czatem i modułami. Zapala go zarówno przeglądarka („offline”), jak i zapytanie do
 * serwera, które nie doszło mimo pozornie działającej sieci; gasi powrót sieci albo pierwsze
 * udane zapytanie. */
export function BezPolaczenia() {
  const [jest, setJest] = useState(polaczone);
  const [serwerNiedostepny, setSerwerNiedostepny] = useState(false);

  useEffect(() => {
    const odswiez = () => {
      setJest(polaczone());
      if (polaczone()) setSerwerNiedostepny(false);
    };
    window.addEventListener("online", odswiez);
    window.addEventListener("offline", odswiez);
    const odpinaj = nasluchujSieci((dziala) => setSerwerNiedostepny(!dziala));
    return () => {
      window.removeEventListener("online", odswiez);
      window.removeEventListener("offline", odswiez);
      odpinaj();
    };
  }, []);

  if (jest && !serwerNiedostepny) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-3 border-b border-warning/40 bg-warning-soft px-4 py-2 text-sm text-warning"
    >
      {!ograniczonyRuch() && (
        <NagranieStartu nazwa="moment-brak-polaczenia" petla className="h-7 w-10 shrink-0 object-contain" />
      )}
      <span>Brak połączenia. Okno działa, ale zlecenia ruszą dopiero, gdy sieć wróci.</span>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
