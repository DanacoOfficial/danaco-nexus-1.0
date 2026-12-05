// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/ui/use-reduced-motion.ts
// Responsibility:   Implements use-reduced-motion.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Odczyt preferencji „ograniczony ruch”. Jedno źródło dla animacji sterowanych skryptem.
//
// Liczy się jedno i drugie: ustawienie systemu (media query) oraz przełącznik na koncie.
// Wcześniej hook widział tylko media query, więc przełącznik w Ustawieniach wyciszał
// nagrania, ale nie przejścia widoków — ustawienie działało w połowie.

import { useEffect, useState } from "react";
import { ograniczonyRuch, przySmianiePreferencji, zastosujRuch } from "../preferences";

const ZAPYTANIE = "(prefers-reduced-motion: reduce)";

export function useReducedMotion(): boolean {
  const [ograniczony, setOgraniczony] = useState(ograniczonyRuch);

  useEffect(() => {
    const odswiez = () => {
      const stan = ograniczonyRuch();
      setOgraniczony(stan);
      zastosujRuch(stan);
    };
    odswiez();
    const odepnij = przySmianiePreferencji(odswiez);
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return odepnij;
    const lista = window.matchMedia(ZAPYTANIE);
    lista.addEventListener("change", odswiez);
    return () => {
      odepnij();
      lista.removeEventListener("change", odswiez);
    };
  }, []);

  return ograniczony;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
