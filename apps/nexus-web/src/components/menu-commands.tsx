// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/menu-commands.tsx
// Responsibility:   Implements menu-commands.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Menu poleceń „/” nad polem wiadomości: grupy, nazwa z argumentami i opis po polsku.

import type { ListaPolecen, Polecenie } from "./commands";

interface Props {
  id: string;
  lista: ListaPolecen;
  pozycje: Polecenie[];
  aktywna: number;
  onWybierz: (polecenie: Polecenie) => void;
  onNajedz: (indeks: number) => void;
}

export function idPozycji(id: string, indeks: number): string {
  return `${id}-${indeks}`;
}

export function MenuPolecen({ id, lista, pozycje, aktywna, onWybierz, onNajedz }: Props) {
  return (
    <div
      id={id}
      role="listbox"
      aria-label="Polecenia"
      className="absolute right-0 bottom-full left-0 z-20 mb-2 max-h-80 overflow-y-auto rounded-xl border border-line bg-raised p-1 shadow-lg dark:shadow-black/30"
    >
      {lista.grupy.map((grupa) => {
        const wGrupie = pozycje.filter((polecenie) => polecenie.grupa === grupa.id);
        if (!wGrupie.length) return null;
        return (
          <div key={grupa.id} role="group" aria-label={grupa.nazwa}>
            <div className="px-2.5 pt-2 pb-1 text-xs font-medium tracking-wide text-muted uppercase">{grupa.nazwa}</div>
            {wGrupie.map((polecenie) => {
              const indeks = pozycje.indexOf(polecenie);
              const kodTylko = polecenie.tryby.includes("code") ? " (sesja Kod)" : "";
              return (
                <div
                  key={polecenie.nazwa}
                  id={idPozycji(id, indeks)}
                  role="option"
                  aria-selected={indeks === aktywna}
                  title={polecenie.opis + kodTylko}
                  // Mysz nie zabiera fokusu polu wiadomości — wybór działa jak Enter.
                  onMouseDown={(event) => {
                    event.preventDefault();
                    onWybierz(polecenie);
                  }}
                  onMouseEnter={() => onNajedz(indeks)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 ${indeks === aktywna ? "bg-app" : ""}`}
                >
                  <div className="text-sm text-fg">
                    <span className="font-medium">/{polecenie.nazwa}</span>
                    {polecenie.argumenty && <span className="text-muted"> {polecenie.argumenty}</span>}
                    {kodTylko && <span className="text-xs text-muted">{kodTylko}</span>}
                  </div>
                  <div className="truncate text-xs text-muted">{polecenie.opis}</div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
