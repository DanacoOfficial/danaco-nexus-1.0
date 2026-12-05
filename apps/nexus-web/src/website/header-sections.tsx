// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/website/header-sections.tsx
// Responsibility:   Implements header-sections.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Nagłówek sekcji całej witryny: kreska z etykietą, tytuł, podtytuł i akapit, do lewej na całym
// paśmie. Wejście to czysty CSS (`.naglowek-sekcji` w website.css), który bez JS kończy na
// stanie widocznym – nagłówek i opis czyta wyszukiwarka. Wariant `h1` to nagłówek strony portalu.

import type { ReactNode } from "react";
import "./website.css";

/** Podtytuł pod nagłówkiem sekcji: mniejszy niż tytuł, większy niż akapit. */
export const KLASA_PODTYTULU =
  "podtytul-sekcji font-heading text-xl leading-snug font-semibold tracking-tight text-balance text-fg md:text-2xl lg:text-3xl";

const KLASA_TYTULU = {
  h1: "font-heading text-4xl leading-[1.05] font-bold tracking-tighter text-balance md:text-6xl lg:text-7xl",
  h2: "font-heading text-3xl leading-tight font-bold tracking-tighter text-balance md:text-5xl lg:text-6xl",
  h3: "font-heading text-2xl leading-tight font-bold tracking-tight text-balance md:text-3xl",
};

export function NaglowekSekcji({
  nad,
  tytul,
  podtytul,
  akapit,
  srodek = false,
  poziom = "h2",
  id,
  children,
  className = "",
}: {
  nad?: string;
  tytul: string;
  podtytul?: string;
  akapit?: ReactNode;
  srodek?: boolean;
  poziom?: "h1" | "h2" | "h3";
  /** Identyfikator nagłówka (na przykład `aria-labelledby` sekcji). */
  id?: string;
  /** Przyciski albo znaczniki pod akapitem. */
  children?: ReactNode;
  className?: string;
}) {
  const Tytul = poziom;
  const strony = poziom === "h1";
  return (
    <div className={`naglowek-sekcji w-full ${srodek ? "text-center" : ""} ${className}`}>
      {nad && (
        <p
          className={`inline-flex items-center gap-3 text-xs font-semibold tracking-[0.08em] text-accent uppercase ${srodek ? "justify-center" : ""}`}
        >
          <span aria-hidden="true" className="naglowek-kreska h-px w-8 bg-current" />
          {nad}
          {srodek && <span aria-hidden="true" className="naglowek-kreska h-px w-8 bg-current" />}
        </p>
      )}
      <Tytul
        id={strony ? "portal-tytul" : id}
        // Na stronie portalu fokus ustawia skrypt po zmianie trasy (czytnik ogłasza tytuł);
        // nagłówek nie jest polem do obsługi, więc bez obrysu fokusu.
        tabIndex={strony ? -1 : undefined}
        className={`${nad ? "mt-4" : ""} ${KLASA_TYTULU[poziom]} outline-none focus-visible:outline-none`}
      >
        {tytul}
      </Tytul>
      {podtytul && <p className={`mt-4 ${KLASA_PODTYTULU}`}>{podtytul}</p>}
      {akapit && (
        <p className={`mt-6 max-w-4xl text-lg leading-relaxed text-muted text-pretty md:text-xl ${srodek ? "mx-auto" : ""}`}>
          {akapit}
        </p>
      )}
      {children && <div className="mt-8">{children}</div>}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
