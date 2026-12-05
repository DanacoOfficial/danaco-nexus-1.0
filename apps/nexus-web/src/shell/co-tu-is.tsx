// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/co-tu-is.tsx
// Responsibility:   Implements co-tu-is.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Jednorazowa karta „Co tu jest” na pustym czacie: pierwsze wejście bez zgadywania, do czego służą
// moduły obok czatu. Znika po „Rozumiem” i nie wraca (pamięć przeglądarki, a bez niej – do końca karty).

import { useEffect, useState } from "react";
import { platnosciApi } from "../payments/api";
import type { NavEntry } from "./module-nav";

const KLUCZ = "nexus:co-tu-jest";
/** Moduły, które karta opisuje – z listy zainstalowanych bierze te, które są (najwyżej cztery). */
const POKAZYWANE = ["pliki", "poczta", "strony", "obrazy", "tlumacz"];
const NARZEDZIA = "mozliwosci";

function czyZamknieta(): boolean {
  try {
    return window.localStorage.getItem(KLUCZ) === "1";
  } catch {
    return false;
  }
}

interface Props {
  entries: NavEntry[];
  onOpenModule: (id: string) => void;
}

export function CoTuJest({ entries, onOpenModule }: Props) {
  const [zamknieta, setZamknieta] = useState(czyZamknieta);
  const [zadania, setZadania] = useState<number | null>(null);

  useEffect(() => {
    if (zamknieta) return;
    let aktualne = true;
    platnosciApi
      .subskrypcja()
      .then((stan) => {
        const limit = stan.limity?.zadania_rownolegle;
        if (aktualne && typeof limit === "number" && limit > 0) setZadania(limit);
      })
      .catch(() => undefined);
    return () => {
      aktualne = false;
    };
  }, [zamknieta]);

  const moduly = POKAZYWANE.map((id) => entries.find((wpis) => wpis.id === id)).filter((wpis): wpis is NavEntry => Boolean(wpis));
  if (zamknieta || moduly.length === 0) return null;

  const zamknij = () => {
    setZamknieta(true);
    try {
      window.localStorage.setItem(KLUCZ, "1");
    } catch {
      // Zablokowane dane witryny – karta zniknie do przeładowania, i tyle.
    }
  };

  return (
    <section
      aria-labelledby="co-tu-jest"
      className="mt-4 w-full max-w-xl rounded-2xl border border-line bg-raised/40 px-4 py-3 text-left [@media(max-height:480px)]:hidden"
    >
      <h3 id="co-tu-jest" className="font-heading text-base font-semibold tracking-tight text-fg">
        Co tu jest
      </h3>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        Czat to punkt wyjścia. Obok niego są moduły, w których wyniki pracy Nexusa czekają jako gotowe pliki:
      </p>
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {moduly.slice(0, 4).map((wpis) => (
          <li key={wpis.id}>
            <button
              type="button"
              onClick={() => onOpenModule(wpis.id)}
              className="ui-nacisk flex w-full flex-col items-start rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-hover"
            >
              <span className="text-sm font-medium text-fg">{wpis.label}</span>
              <span className="line-clamp-1 text-[13px] leading-snug text-muted" title={wpis.description}>
                {wpis.description}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] leading-relaxed text-muted">
        Pełną listę możliwości pokazują{" "}
        <button type="button" onClick={() => onOpenModule(NARZEDZIA)} className="font-medium text-accent hover:underline">
          Narzędzia
        </button>
        .{zadania !== null && ` Limit zadań pracujących naraz w Twoim planie: ${zadania}.`}
      </p>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={zamknij}
          className="rounded-lg border border-line px-3 py-1.5 text-sm text-fg transition-colors hover:bg-hover"
        >
          Rozumiem
        </button>
      </div>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
