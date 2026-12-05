// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/payments/credits.tsx
// Responsibility:   Implements credits.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wykorzystanie dostępu: pasek zamiast liczb.
//
// Kredyt jest jednostką rozliczeniową między nami a dostawcą modelu, nie towarem dla
// użytkownika — dlatego widać wyłącznie pasek wykorzystania. Przedłużenie dostępu i zmiana
// planu są w panelu konta Nexus Home.

import { useEffect, useState } from "react";
import { ApiError } from "../api";
import { platnosciApi, type KredytyInfo } from "./api";
import { OdsylaczPaneluKonta } from "./link-panel-accounts";

const BARWY: Record<KredytyInfo["stan"], { pasek: string; tekst: string }> = {
  w_porzadku: { pasek: "bg-accent-fill", tekst: "text-muted" },
  konczy_sie: { pasek: "bg-warning", tekst: "text-warning" },
  wyczerpany: { pasek: "bg-danger", tekst: "text-danger" },
};

const OPISY: Record<KredytyInfo["stan"], string> = {
  w_porzadku: "Dostęp w tym okresie rozliczeniowym.",
  konczy_sie: "Dostęp w tym okresie dobiega końca – warto go przedłużyć, zanim zadania staną.",
  wyczerpany: "Dostęp w tym okresie się wyczerpał. Nowe zadania ruszą po przedłużeniu.",
};

const OPIS_BEZ_PLANU = "Konto nie ma jeszcze planu z asystentem. Zadania ruszą po wyborze planu.";

function Pasek({ stan }: { stan: KredytyInfo }) {
  const opis = stan.bez_planu ? OPIS_BEZ_PLANU : OPISY[stan.stan];
  const procent = Math.round(Math.min(1, Math.max(0, stan.zuzycie)) * 100);
  return (
    <div className="mt-4">
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-hover"
        role="meter"
        aria-valuenow={procent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Wykorzystanie dostępu"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-(--duration-slower) ${BARWY[stan.stan].pasek}`}
          style={{ width: `${procent}%` }}
        />
      </div>
      <p className={`mt-2 text-sm ${BARWY[stan.stan].tekst}`} role={stan.stan === "w_porzadku" ? undefined : "status"}>
        {opis}
      </p>
    </div>
  );
}

export function Kredyty() {
  const [stan, setStan] = useState<KredytyInfo | null>(null);
  const [blad, setBlad] = useState("");

  useEffect(() => {
    platnosciApi
      .kredyty()
      .then(setStan)
      .catch((awaria) =>
        setBlad(awaria instanceof ApiError ? awaria.message : "Nie udało się pobrać stanu dostępu."),
      );
  }, []);

  if (blad) {
    return (
      <section className="rounded-2xl border border-line bg-raised p-5">
        <p role="alert" className="text-sm text-danger">
          {blad}
        </p>
      </section>
    );
  }
  if (!stan) {
    return (
      <section className="rounded-2xl border border-line bg-raised p-5">
        <p className="text-sm text-muted">Wczytywanie…</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="kredyty-naglowek" className="rounded-2xl border border-line bg-raised p-5">
      <h2 id="kredyty-naglowek" className="font-heading text-base font-semibold text-fg">
        Wykorzystanie
      </h2>
      <Pasek stan={stan} />
      <div className="mt-4">
        <OdsylaczPaneluKonta sekcja="plan" wariant={stan.stan === "w_porzadku" ? "secondary" : "primary"}>
          {stan.bez_planu ? "Wybierz plan" : "Dokup dostęp"}
        </OdsylaczPaneluKonta>
      </div>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
