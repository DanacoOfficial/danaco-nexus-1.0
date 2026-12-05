// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/website/card.tsx
// Responsibility:   Implements card.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta i siatka kart całej witryny: szkło, obwódka, poświata pod kursorem i uniesienie
// (`.landing-karta`, `.karta-akcji`), opcjonalna okładka u góry. Siatka odsłania karty kaskadą
// po wejściu w kadr; ostatnia nieparzysta karta w dwóch kolumnach bierze całą szerokość.

import { Children, type ElementType, type ReactNode } from "react";
import { kaskada, useWidocznosc } from "../motion";
import "../landing/action.css";

const KOLUMNY = {
  1: "grid-cols-1",
  2: "sm:grid-cols-2 [&>*:last-child:nth-child(odd)]:sm:col-span-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 xl:grid-cols-4",
} as const;

export function SiatkaKart({
  kolumny = 3,
  children,
  className = "",
  jako: Kontener = "ul",
}: {
  kolumny?: keyof typeof KOLUMNY;
  children: ReactNode;
  className?: string;
  jako?: "ul" | "div";
}) {
  const [siatka, widoczne] = useWidocznosc<HTMLUListElement & HTMLDivElement>();
  const Element = Kontener === "ul" ? "li" : "div";
  return (
    <Kontener ref={siatka} className={`grid gap-4 ${KOLUMNY[kolumny]} ${className}`}>
      {Children.toArray(children).map((dziecko, indeks) => (
        <Element
          key={indeks}
          className="ui-ujawnij flex"
          data-widoczny={widoczne ? "true" : "false"}
          style={kaskada(indeks)}
        >
          {dziecko}
        </Element>
      ))}
    </Kontener>
  );
}

export function Karta({
  tytul,
  nad,
  opis,
  okladka,
  ikona,
  stopka,
  children,
  className = "",
  naglowek: Naglowek = "h3",
}: {
  tytul?: ReactNode;
  /** Nadtytuł: dla kogo, rodzaj, data. */
  nad?: ReactNode;
  opis?: ReactNode;
  /** Obraz albo pętla nad treścią karty (zwykle `BlokMedium` bez ramki). */
  okladka?: ReactNode;
  ikona?: ReactNode;
  stopka?: ReactNode;
  children?: ReactNode;
  className?: string;
  naglowek?: ElementType;
}) {
  return (
    <div className={`landing-karta karta-akcji group flex w-full flex-col overflow-hidden ${className}`}>
      {okladka && <div className="ruch-kadr relative border-b border-line">{okladka}</div>}
      <div className="flex grow flex-col gap-2 p-6">
        {ikona && (
          <span className="mb-2 grid size-10 place-items-center rounded-lg bg-accent-soft text-accent transition-transform duration-(--duration-base) group-hover:scale-110">
            {ikona}
          </span>
        )}
        {nad && <p className="text-xs font-semibold tracking-[0.08em] text-accent uppercase">{nad}</p>}
        {tytul && (
          <Naglowek className="karta-akcji-tytul font-heading text-lg font-bold tracking-tight text-fg">{tytul}</Naglowek>
        )}
        {opis && <p className="text-sm leading-relaxed text-muted">{opis}</p>}
        {children}
        {stopka && <div className="mt-auto pt-3">{stopka}</div>}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
