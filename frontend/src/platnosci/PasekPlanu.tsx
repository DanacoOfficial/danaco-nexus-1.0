// Pasek nad rozmową, gdy dostęp w okresie dobiega końca albo się wyczerpał: prowadzi prosto
// do planu w panelu konta Nexus Home. Przy dostępie „w porządku” nie zajmuje miejsca.
//
// Członek grupy planu nie zmienia — wspólny zakres pracy przedłuża założyciel, więc pasek
// mówi o tym i nie ma przycisku. Konto bez planu z asystentem dostaje zaproszenie do wyboru
// planu zamiast „dostęp się wyczerpał”.

import { useEffect, useState } from "react";
import { platnosciApi, type KredytyInfo } from "./api";
import { OdsylaczPaneluKonta } from "./OdsylaczPaneluKonta";

type StanPaska = Exclude<KredytyInfo["stan"], "w_porzadku">;

const OPISY: Record<StanPaska, string> = {
  konczy_sie: "Dostęp w tym okresie dobiega końca.",
  wyczerpany: "Dostęp w tym okresie się wyczerpał.",
};

const OPISY_GRUPY: Record<StanPaska, string> = {
  konczy_sie: "Wspólny zakres pracy grupy w tym okresie dobiega końca.",
  wyczerpany: "Wspólny zakres pracy grupy w tym okresie się wyczerpał.",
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
  if (dostep.bez_planu && !dostep.grupa?.czlonek) {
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
      {dostep.grupa?.czlonek ? (
        <span className={`min-w-0 ${barwa}`}>
          {OPISY_GRUPY[stan]}
          {wykorzystano} Przedłuża go założyciel grupy.
        </span>
      ) : (
        <>
          <span className={`min-w-0 ${barwa}`}>
            {OPISY[stan]}
            {wykorzystano}
          </span>
          <OdsylaczPaneluKonta sekcja="plan" wariant="primary" className="ml-auto">
            Zmień plan
          </OdsylaczPaneluKonta>
        </>
      )}
    </div>
  );
}
