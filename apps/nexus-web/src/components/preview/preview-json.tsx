// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/preview-json.tsx
// Responsibility:   Implements preview-json.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podgląd JSON: drzewo zwijane, tekst sformatowany, źródło; błąd składni z numerem wiersza i kolumny.

import { useMemo, useState } from "react";
import { Karty, PanelKarty } from "./cards";
import { analizujJson, formatujJson } from "./json";
import { PodgladTekstu } from "./preview-text";
import type { OpcjeKodu } from "./types";

const PORCJA = 200;

function Wartosc({ wartosc }: { wartosc: unknown }) {
  if (wartosc === null) return <span className="text-muted">null</span>;
  if (typeof wartosc === "string") return <span className="break-all text-success">„{wartosc}”</span>;
  if (typeof wartosc === "number") return <span className="text-warning">{String(wartosc)}</span>;
  return <span className="text-accent">{String(wartosc)}</span>;
}

function Wezel({ nazwa, wartosc, poziom }: { nazwa: string | null; wartosc: unknown; poziom: number }) {
  const zlozony = typeof wartosc === "object" && wartosc !== null;
  const [otwarty, ustawOtwarty] = useState(poziom < 2);
  const [widoczne, ustawWidoczne] = useState(PORCJA);
  const wpisy = zlozony ? Object.entries(wartosc as object) : [];
  const tablica = Array.isArray(wartosc);
  const etykieta = nazwa === null ? null : <span className="text-fg">{tablica ? nazwa : `„${nazwa}”`}: </span>;

  if (!zlozony) {
    return (
      <li className="py-0.5 pl-5">
        {etykieta}
        <Wartosc wartosc={wartosc} />
      </li>
    );
  }
  return (
    <li className="py-0.5">
      <button
        type="button"
        className="flex items-baseline gap-1.5 rounded-sm text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus-ring"
        aria-expanded={otwarty}
        onClick={() => ustawOtwarty(!otwarty)}
      >
        <span aria-hidden className="inline-block w-3.5 text-muted">
          {otwarty ? "▾" : "▸"}
        </span>
        <span>
          {etykieta}
          <span className="text-muted">{tablica ? `[${wpisy.length}]` : `{${wpisy.length}}`}</span>
        </span>
      </button>
      {otwarty && (
        <ul className="ml-3 border-l border-line pl-2">
          {wpisy.slice(0, widoczne).map(([klucz, dziecko]) => (
            <Wezel key={klucz} nazwa={klucz} wartosc={dziecko} poziom={poziom + 1} />
          ))}
          {wpisy.length > widoczne && (
            <li className="py-1 pl-5">
              <button type="button" className="text-accent underline" onClick={() => ustawWidoczne(widoczne + PORCJA)}>
                Pokaż więcej ({wpisy.length - widoczne})
              </button>
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

export function PodgladJson({ tekst, nazwa, opcje }: { tekst: string; nazwa: string; opcje: OpcjeKodu }) {
  const wynik = useMemo(() => analizujJson(tekst), [tekst]);
  const [karta, ustawKarte] = useState(wynik.ok ? "drzewo" : "zrodlo");
  const formatowany = useMemo(() => (wynik.ok ? formatujJson(wynik.wartosc) : ""), [wynik]);
  const karty = wynik.ok
    ? [
        { id: "drzewo", etykieta: "Drzewo" },
        { id: "sformatowany", etykieta: "Sformatowany" },
        { id: "zrodlo", etykieta: "Źródło" },
      ]
    : [{ id: "zrodlo", etykieta: "Źródło" }];
  const aktywna = karty.some((k) => k.id === karta) ? karta : "zrodlo";

  return (
    <div className="flex size-full min-h-0 flex-col">
      {!wynik.ok && (
        <div role="alert" className="border-b border-line bg-danger-soft px-4 py-2 text-sm text-fg">
          <strong>Błąd składni JSON w wierszu {wynik.wiersz}, kolumnie {wynik.kolumna}.</strong> {wynik.komunikat}
        </div>
      )}
      <Karty karty={karty} aktywna={aktywna} naZmiane={ustawKarte} etykieta="Widok JSON" prefiks="json" />
      <PanelKarty id={aktywna} prefiks="json">
        {aktywna === "drzewo" && wynik.ok && (
          <div className="size-full overflow-auto p-3 font-mono text-[13px]">
            <ul aria-label={`Drzewo pliku ${nazwa}`}>
              <Wezel nazwa={null} wartosc={wynik.wartosc} poziom={0} />
            </ul>
          </div>
        )}
        {aktywna === "sformatowany" && <PodgladTekstu tekst={formatowany} jezyk="json" nazwa={nazwa} opcje={opcje} />}
        {aktywna === "zrodlo" && <PodgladTekstu tekst={tekst} jezyk="json" nazwa={nazwa} opcje={opcje} />}
      </PanelKarty>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
