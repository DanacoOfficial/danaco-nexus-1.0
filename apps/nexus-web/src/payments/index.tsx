// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/payments/index.tsx
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Moduł „Twój plan”: plan i limity według Nexus Home oraz wykorzystanie dostępu. Zmiana planu,
// przedłużenie dostępu, faktury i grupa są w panelu konta Nexus Home.

import { useEffect, useState, type ReactNode, type SVGProps } from "react";
import { ApiError } from "../api";
import { AlertIcon } from "../components/icons";
import { ModuleHeader } from "../modules/_creative/ui";
import type { NexusModule } from "../modules/registry";
import { Kredyty } from "./credits";
import { OdsylaczPaneluKonta } from "./link-panel-accounts";
import { OPISY_STATUSU, opisPrzestrzeni, opisPublikacjiStron, platnosciApi, zadaniaNaraz, znanyLimitMb, type SubskrypcjaInfo } from "./api";

const RAMKA = "mx-auto max-w-page space-y-5 px-4 py-6 md:px-6";

/** Nagłówek modułu i pojemnik przewijania: powłoka daje modułowi stałą wysokość, więc bez pojemnika treść ponad ekran ginie. */
function Przewijany({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <ModuleHeader title="Twój plan" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={RAMKA}>{children}</div>
      </div>
    </div>
  );
}

export function PlatnosciIcon({ size = 24, ...reszta }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...reszta}
    >
      <rect x="2.5" y="5" width="19" height="14" rx="3" />
      <path d="M2.5 10h19M6.5 15h3" />
    </svg>
  );
}

/** Limity planu, które Nexus stosuje, jako krótkie wiersze; pozycje bez wartości pomija. */
export function wierszeLimitow(limity: SubskrypcjaInfo["limity"]): string[] {
  const wiersze = [`Zadania: ${zadaniaNaraz(limity.zadania_rownolegle)}`];
  if (znanyLimitMb(limity.plik_mb)) wiersze.push(`Plik do ${opisPrzestrzeni(limity.plik_mb)}`);
  if (typeof limity.przestrzen_mb === "number" && limity.przestrzen_mb > 0) {
    wiersze.push(`Miejsce na pliki: ${opisPrzestrzeni(limity.przestrzen_mb)}`);
  }
  const strony = opisPublikacjiStron(limity.strony);
  if (strony) wiersze.push(strony);
  return wiersze;
}

function Plan({ subskrypcja }: { subskrypcja: SubskrypcjaInfo }) {
  const status = OPISY_STATUSU[subskrypcja.status] ?? "";
  return (
    <section aria-labelledby="plan-naglowek" className="rounded-2xl border border-line bg-raised p-5">
      <h2 id="plan-naglowek" className="font-heading text-base font-semibold text-fg">
        {subskrypcja.nazwa_planu || "Bez planu"}
      </h2>
      {status && <p className="mt-1 text-sm text-muted">{status}</p>}
      <ul className="mt-4 space-y-1.5 text-sm text-fg">
        {wierszeLimitow(subskrypcja.limity).map((wiersz) => (
          <li key={wiersz}>{wiersz}</li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap gap-2">
        <OdsylaczPaneluKonta sekcja="plan" wariant="primary">
          Zmień plan
        </OdsylaczPaneluKonta>
        <OdsylaczPaneluKonta>Zarządzaj kontem</OdsylaczPaneluKonta>
      </div>
    </section>
  );
}

export function PlatnosciPage() {
  const [subskrypcja, setSubskrypcja] = useState<SubskrypcjaInfo | null>(null);
  const [blad, setBlad] = useState("");

  useEffect(() => {
    platnosciApi
      .subskrypcja()
      .then(setSubskrypcja)
      .catch((awaria) => setBlad(awaria instanceof ApiError ? awaria.message : "Nie udało się wczytać planu."));
  }, []);

  return (
    <Przewijany>
      {blad ? (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
        >
          <AlertIcon size={16} /> {blad}
        </p>
      ) : subskrypcja ? (
        <Plan subskrypcja={subskrypcja} />
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted">
          <span className="spinner" /> Wczytywanie planu…
        </p>
      )}
      <Kredyty />
    </Przewijany>
  );
}

/** Opis modułu dla rejestru interfejsu (src/modules/payments/index.tsx re-eksportuje go). */
export const module: NexusModule = {
  id: "platnosci",
  aliasy: ["plan"],
  label: "Twój plan",
  description: "Plan, limity i wykorzystanie dostępu. Zmiany planu i płatności – w panelu konta Nexus Home.",
  icon: PlatnosciIcon,
  order: 95,
  Page: PlatnosciPage,
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
