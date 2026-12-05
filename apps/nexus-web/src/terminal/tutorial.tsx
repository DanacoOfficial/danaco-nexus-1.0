// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/tutorial.tsx
// Responsibility:   Implements tutorial.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Samouczek terminala: krótki przewodnik krok po kroku w oknie dialogowym (ui/dialog:
// natywny <dialog>, pułapka fokusu i Esc od przeglądarki). Pokazuje się przy pierwszym
// otwarciu terminala, potem wraca przyciskiem „Samouczek”.

import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { KROKI_SAMOUCZKA } from "./tutorial-steps";

export interface SamouczekProps {
  otwarty: boolean;
  naZmiane: (otwarty: boolean) => void;
}

export function Samouczek({ otwarty, naZmiane }: SamouczekProps) {
  const [krok, setKrok] = useState(0);
  const ostatni = KROKI_SAMOUCZKA.length - 1;
  const dane = KROKI_SAMOUCZKA[krok]!;

  // Każde otwarcie zaczyna od pierwszego kroku.
  useEffect(() => {
    if (otwarty) setKrok(0);
  }, [otwarty]);

  return (
    <Dialog open={otwarty} onOpenChange={naZmiane} variant="form" title="Samouczek terminala">
      <div className="grid gap-3" aria-live="polite">
        <p className="text-subtle" style={{ font: "var(--text-style-caption)" }}>
          Krok {krok + 1} z {KROKI_SAMOUCZKA.length}
        </p>
        <h3 className="font-heading text-fg" style={{ fontSize: "var(--font-size-md)", fontWeight: "var(--font-weight-semibold)" }}>
          {dane.tytul}
        </h3>
        {dane.tresc.map((akapit) => (
          <p key={akapit} className="text-muted" style={{ font: "var(--text-style-body)" }}>
            {akapit}
          </p>
        ))}
        {dane.polecenia ? (
          <ul className="grid gap-1" aria-label="Przykładowe polecenia">
            {dane.polecenia.map((polecenie) => (
              <li key={polecenie}>
                <code className="rounded-sm bg-code px-2 py-1 font-mono text-sm text-fg">{polecenie}</code>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="flex items-center justify-between" style={{ gap: "var(--space-2)" }}>
        <Button variant="ghost" size="sm" onClick={() => naZmiane(false)}>
          Pomiń
        </Button>
        <span className="flex" style={{ gap: "var(--space-2)" }}>
          <Button variant="secondary" size="sm" disabled={krok === 0} onClick={() => setKrok((poprzedni) => Math.max(0, poprzedni - 1))}>
            Wstecz
          </Button>
          {krok < ostatni ? (
            <Button variant="primary" size="sm" onClick={() => setKrok((poprzedni) => Math.min(ostatni, poprzedni + 1))} data-ui-autofokus="">
              Dalej
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={() => naZmiane(false)} data-ui-autofokus="">
              Zakończ
            </Button>
          )}
        </span>
      </div>
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
