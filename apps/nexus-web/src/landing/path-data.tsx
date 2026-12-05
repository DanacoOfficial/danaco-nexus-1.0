// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/path-data.tsx
// Responsibility:   Implements path-data.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Schemat drogi danych w sekcji „Prywatność”: urządzenia → serwer Danaco → silnik Nexusa.
//
// Łączniki mają płynące punkty — widać, że
// dane idą szyfrowanym połączeniem do serwera, a dalej wychodzi tylko treść bieżącego
// zadania. Punkty są ozdobą (`aria-hidden`); przy ograniczonym ruchu stoją.

import { PhoneIcon, WindowsIcon } from "../shell/icons";
import "./path-data.css";

const ZAWARTOSC_SERWERA = [
  "Pliki i wyniki",
  "Historia rozmów",
  "Baza wiedzy",
  "Narzędzia",
  "Chmura osobista",
  "Hasła i logowanie",
];

function Lacznik({ podpis }: { podpis: string }) {
  return (
    <div className="droga-lacznik">
      <span className="droga-lacznik__linia" aria-hidden="true">
        <span className="droga-lacznik__punkt" />
      </span>
      <p className="font-mono text-xs text-subtle">{podpis}</p>
      <span className="droga-lacznik__linia" aria-hidden="true">
        <span className="droga-lacznik__punkt droga-lacznik__punkt--drugi" />
      </span>
    </div>
  );
}

export function DrogaDanych() {
  return (
    <div className="landing-karta droga-danych p-6 md:p-8">
      <div className="flex justify-center gap-8 text-sm text-muted">
        <span className="droga-urzadzenie">
          <PhoneIcon size={22} /> Telefon
        </span>
        <span className="droga-urzadzenie">
          <WindowsIcon size={22} /> Komputer
        </span>
      </div>
      <Lacznik podpis="Szyfrowane połączenie" />
      <div className="droga-serwer rounded-lg border border-accent/40 bg-accent-soft/40 p-5">
        <p className="text-center font-heading text-lg font-bold">
          Serwer Danaco
        </p>
        <ul className="mt-4 grid grid-cols-2 gap-2 text-sm text-muted">
          {ZAWARTOSC_SERWERA.map((pozycja) => (
            <li
              key={pozycja}
              className="rounded-sm bg-app/60 px-2.5 py-1.5 transition-colors hover:bg-app hover:text-fg"
            >
              {pozycja}
            </li>
          ))}
        </ul>
      </div>
      <Lacznik podpis="Tylko to, czego wymaga zadanie" />
      <p className="rounded-lg border border-dashed border-line-strong px-4 py-3 text-center text-sm">
        Silnik Nexusa, który planuje pracę
      </p>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
