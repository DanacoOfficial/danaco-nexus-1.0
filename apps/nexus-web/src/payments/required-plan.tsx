// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/payments/required-plan.tsx
// Responsibility:   Implements required-plan.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Odmowa 402 dla planu bez asystenta Nexus: stan konta, nie awaria — powód od serwera i wybór
// planu w panelu konta Nexus Home (nowa karta, żeby rozmowa została na miejscu).

import { useId } from "react";
import { buttonClass } from "../modules/_office/ui";
import { Button } from "../ui";

export function WymaganyPlan({
  komunikat,
  plany,
  onZamknij,
}: {
  komunikat: string;
  plany: string;
  onZamknij?: () => void;
}) {
  const naglowek = useId();
  return (
    <section
      role="alert"
      aria-labelledby={naglowek}
      className="rounded-2xl border border-warning/50 bg-raised p-4 shadow-lg"
    >
      <h2 id={naglowek} className="font-heading text-base font-semibold text-fg">
        Twój plan nie obejmuje asystenta
      </h2>
      <p className="mt-1 text-sm text-muted">{komunikat}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={plany} target="_blank" rel="noopener" className={buttonClass.primary}>
          Wybierz plan
        </a>
        {onZamknij && (
          <Button variant="ghost" onClick={onZamknij}>
            Zamknij
          </Button>
        )}
      </div>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
