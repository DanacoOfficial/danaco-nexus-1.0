// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/payments/bar-plan.tsx
// Responsibility:   Implements bar-plan.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pasek nad rozmową, gdy dostęp w okresie dobiega końca albo się wyczerpał: prowadzi prosto
// do planu w panelu konta Nexus Home. Przy dostępie „w porządku” nie zajmuje miejsca.
// Konto bez planu z asystentem dostaje zaproszenie do wyboru planu zamiast „dostęp się wyczerpał”.

import { useEffect, useState } from "react";
import { platnosciApi, type KredytyInfo } from "./api";
import { OdsylaczPaneluKonta } from "./link-panel-accounts";

type StanPaska = Exclude<KredytyInfo["stan"], "w_porzadku">;

const OPISY: Record<StanPaska, string> = {
  konczy_sie: "Dostęp w tym okresie dobiega końca.",
  wyczerpany: "Dostęp w tym okresie się wyczerpał.",
};

/** Ile dostępu wykorzystano, w pełnych procentach; `null`, gdy serwer nie podał zużycia. */
export function procentZuzycia(zuzycie: number | undefined): number | null {
  if (typeof zuzycie !== "number" || Number.isNaN(zuzycie)) return null;
  return Math.round(Math.min(1, Math.max(0, zuzycie)) * 100);
}

export function PasekPlanu() {
  const [dostep, setDostep] = useState<KredytyInfo | null>(null);

  useEffect(() => {
    let aktualne = true;
    platnosciApi
      .kredyty()
      .then((dane) => {
        if (aktualne) setDostep(dane);
      })
      .catch(() => undefined);
    return () => {
      aktualne = false;
    };
  }, []);

  if (!dostep || dostep.stan === "w_porzadku") return null;
  if (dostep.bez_planu) {
    return (
      <div className="flex flex-nowrap items-center gap-3 border-b border-line/60 bg-raised/70 px-4 py-2 text-sm">
        <span className="min-w-0 text-muted">Zadania ruszą po wyborze planu z asystentem.</span>
        <OdsylaczPaneluKonta sekcja="plan" wariant="primary" className="ml-auto">
          Wybierz plan
        </OdsylaczPaneluKonta>
      </div>
    );
  }
  const stan = dostep.stan;
  const procent = procentZuzycia(dostep.zuzycie);
  const barwa = stan === "wyczerpany" ? "text-danger" : "text-warning";
  const wykorzystano = procent !== null ? ` Wykorzystano ${procent}%.` : "";
  return (
    <div className="flex flex-nowrap items-center gap-3 border-b border-line/60 bg-raised/70 px-4 py-2 text-sm">
      <span className={`min-w-0 ${barwa}`}>
        {OPISY[stan]}
        {wykorzystano}
      </span>
      <OdsylaczPaneluKonta sekcja="plan" wariant="primary" className="ml-auto">
        Zmień plan
      </OdsylaczPaneluKonta>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
