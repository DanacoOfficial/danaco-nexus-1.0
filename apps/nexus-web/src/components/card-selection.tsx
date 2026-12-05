// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/card-selection.tsx
// Responsibility:   Implements card-selection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta w rozmowie: agent prosi „kliknij, co wyciąć” (narzędzie ask_user_selection).
//
// Kliknięcia idą do POST /api/zaznaczenia/{id}; narzędzie agenta czeka na nie i oddaje je
// jako swój wynik, więc praca biegnie dalej bez nowej wiadomości w rozmowie.

import { useState } from "react";
import { apiRequest, downloadUrl, type ProsbaZaznaczenia } from "../api";
import { komunikatDlaKlienta } from "../errors";
import { ZaznaczanieObrazu, type Zaznaczenie } from "./selection-image";

export function KartaZaznaczenia({ prosba }: { prosba: ProsbaZaznaczenia }) {
  const [stan, setStan] = useState<"czeka" | "wysylam" | "wyslane" | "anulowane">("czeka");
  const [blad, setBlad] = useState("");

  const wyslij = async (tresc: Partial<Zaznaczenie> & { anuluj?: boolean }) => {
    setStan("wysylam");
    setBlad("");
    try {
      await apiRequest("POST", `/api/zaznaczenia/${prosba.id}`, tresc);
      setStan(tresc.anuluj ? "anulowane" : "wyslane");
    } catch (failure) {
      setStan("czeka");
      setBlad(komunikatDlaKlienta(failure));
    }
  };

  if (stan === "wyslane") {
    return <p className="mt-2.5 ml-7 text-sm text-muted">Zaznaczenie wysłane – Nexus liczy maskę.</p>;
  }
  if (stan === "anulowane") {
    return <p className="mt-2.5 ml-7 text-sm text-muted">Zaznaczanie pominięte.</p>;
  }
  return (
    <div className="mt-2.5 ml-7 space-y-2 rounded-xl border border-accent/50 bg-app p-3">
      <p className="text-sm">{prosba.pytanie}</p>
      <ZaznaczanieObrazu
        src={downloadUrl(prosba.plik, true)}
        rodzaj={prosba.rodzaj}
        szerokosc={prosba.szerokosc}
        wysokosc={prosba.wysokosc}
        zatwierdz="Gotowe"
        zajete={stan === "wysylam"}
        onZatwierdz={(zaznaczenie) => void wyslij(zaznaczenie)}
        onAnuluj={() => void wyslij({ anuluj: true })}
      />
      {blad && (
        <p className="text-xs text-danger" role="alert">
          {blad}
        </p>
      )}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
