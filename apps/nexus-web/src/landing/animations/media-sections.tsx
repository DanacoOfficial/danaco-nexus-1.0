// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/animations/media-sections.tsx
// Responsibility:   Implements media-sections.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Blok medium pod nagłówkiem sekcji strony produktu: film sekcji albo animacja
// w kodzie, jeden rejestr dla dziesięciu sekcji. Klucze to klucze `WSTEPY_SEKCJI`; sekcja 08
// ma własne filmy, a sekcja 10 (wezwanie końcowe) – znak z hasłem (`ZnakZHaslem`).

import type { ReactNode } from "react";

import "./animations.css";
import { CzatVsNexus } from "./chat-vs-nexus";
import { DzienZNexusem } from "./day-with-nexus";
import { LogoWAkcji } from "./logo-in-action";
import { OdPomysluDoDziela } from "./from-pomyslu-to-dziela";
import { PetlaFilmu } from "./loop-film";
import { RutynaOddajeCzas } from "./routine-returns-time";
import { ZegarKrokow } from "./clock-steps";
import { Zespol } from "./team";

export type KluczMedium = "wszystko" | "praca" | "zycie" | "tworczosc" | "zespol" | "rutyna" | "dzialanie" | "czas";

export const MEDIA_SEKCJI: Record<KluczMedium, { uklad: string; tresc: () => ReactNode }> = {
  wszystko: {
    uklad: "",
    tresc: () => <PetlaFilmu temat="nexus-wszystko" pion opis="Film: Wszystko, czego potrzebujesz. W jednym miejscu" />,
  },
  praca: {
    uklad: "",
    tresc: () => <PetlaFilmu temat="nexus-praca" pion opis="Film: Stworzony do pracy" />,
  },
  zycie: {
    uklad: "md:grid-cols-[2fr_1fr] items-center",
    tresc: () => (
      <>
        <DzienZNexusem />
        <div className="mx-auto w-full max-w-72">
          <PetlaFilmu temat="nexus-produktywnosc" kadr="9:16" opis="Film: jedno zdanie zamiast dziesięciu kliknięć, na telefonie" />
        </div>
      </>
    ),
  },
  tworczosc: { uklad: "", tresc: () => <OdPomysluDoDziela /> },
  zespol: { uklad: "", tresc: () => <Zespol /> },
  rutyna: {
    uklad: "md:grid-cols-2 items-center",
    tresc: () => (
      <>
        <RutynaOddajeCzas />
        <PetlaFilmu temat="nexus-automatyzacja" opis="Film: automatyzacja, Nexus układa kroki i wykonuje je po kolei" />
      </>
    ),
  },
  dzialanie: {
    uklad: "md:grid-cols-[2fr_1fr] items-stretch",
    tresc: () => (
      <>
        <CzatVsNexus />
        <LogoWAkcji />
      </>
    ),
  },
  czas: {
    uklad: "md:grid-cols-[1fr_2fr] items-center",
    tresc: () => (
      <>
        <ZegarKrokow />
        <PetlaFilmu temat="nexus-czas" pion opis="Film: Czas jest najcenniejszym zasobem" />
      </>
    ),
  },
};

export function MediumSekcji({ klucz }: { klucz: string }) {
  const medium = MEDIA_SEKCJI[klucz as KluczMedium];
  if (!medium) return null;
  return (
    <div className={`medium-sekcji mt-10 grid gap-4 md:mt-12 ${medium.uklad}`} data-medium={klucz}>
      {medium.tresc()}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
