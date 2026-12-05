// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/payments/missing-credits.tsx
// Responsibility:   Implements missing-credits.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Odmowa z braku środków (402): stan konta, nie awaria — powód od serwera i wyjście do planu
// w panelu konta Nexus Home. Bez słowa „kredyty”: jednostka rozliczeniowa jest nasza, nie użytkownika.

import { useId } from "react";
import { Button } from "../ui";
import { OdsylaczPaneluKonta } from "./link-panel-accounts";

export function BrakKredytow({ komunikat, onZamknij }: { komunikat: string; onZamknij?: () => void }) {
  const naglowek = useId();
  return (
    <section
      role="alert"
      aria-labelledby={naglowek}
      className="rounded-2xl border border-warning/50 bg-raised p-4 shadow-lg"
    >
      <h2 id={naglowek} className="font-heading text-base font-semibold text-fg">
        Za mało środków
      </h2>
      <p className="mt-1 text-sm text-muted">{komunikat}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <OdsylaczPaneluKonta sekcja="plan" wariant="primary">
          Dokup dostęp
        </OdsylaczPaneluKonta>
        <OdsylaczPaneluKonta sekcja="plan">Zmień plan</OdsylaczPaneluKonta>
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
