// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/website/prompt.tsx
// Responsibility:   Implements prompt.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wezwanie na końcu strony: panel w szkle z ruchomym znakiem, hasłem i przyciskami –
// to samo zamknięcie na każdej stronie portalu, w duchu wezwania końcowego ze strony produktu.

import type { ReactNode } from "react";
import { ZnakRuchu } from "../motion";
import "../landing/sections-bottom.css";

export function Wezwanie({ tytul, opis, children }: { tytul: string; opis?: ReactNode; children?: ReactNode }) {
  return (
    <section className="py-12 md:py-16">
      <div className="wezwanie-panel relative isolate overflow-hidden rounded-(--radius-2xl) px-6 py-14 text-center md:px-12 md:py-20">
        <ZnakRuchu moment="sukces" rozmiar={56} className="mx-auto" />
        <h2 className="mt-6 font-heading text-3xl leading-tight font-bold tracking-tighter text-balance md:text-5xl">{tytul}</h2>
        {opis && <p className="mx-auto mt-5 max-w-2xl text-lg text-muted text-pretty">{opis}</p>}
        {children && <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>}
      </div>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
