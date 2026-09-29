// Pasek nad rozmową, gdy dostęp w okresie dobiega końca albo się wyczerpał.
//
// Zmiana planu była wyłącznie w module Płatności: na telefonie pod „Więcej”, na komputerze
// w menu konta. Właściciel, który szukał wyższego planu z wnętrza aplikacji, nie znalazł
// go wcale. Pasek pojawia się dokładnie wtedy, gdy wyższy plan jest potrzebny, i prowadzi
// prosto do wyboru planu. Przy dostępie „w porządku” nie zajmuje miejsca.
//
// Członek opłaconej grupy planu nie zmienia: wspólny zakres pracy przedłuża założyciel,
// więc pasek mówi, kto to zrobi, i nie ma przycisku.
//
// Świeże konto nie ma jeszcze przydziału (start przychodzi z pierwszym zadaniem): zamiast
// „dostęp się wyczerpał” pasek zaprasza do pierwszego zadania.

import { useEffect, useState } from "react";
import { platnosciApi, zalozycielGrupy, type KredytyInfo, type PlanGrupyInfo } from "./api";

type StanPaska = Exclude<KredytyInfo["stan"], "w_porzadku">;

const OPISY: Record<StanPaska, string> = {
  konczy_sie: "Dostęp w tym okresie dobiega końca.",
  wyczerpany: "Dostęp w tym okresie się wyczerpał.",
};

const OPISY_GRUPY: Record<StanPaska, string> = {
  konczy_sie: "Wspólny zakres pracy grupy w tym okresie dobiega końca.",
  wyczerpany: "Wspólny zakres pracy grupy w tym okresie się wyczerpał.",
};

export function PasekPlanu({ onZmienPlan }: { onZmienPlan: () => void }) {
  const [stan, setStan] = useState<KredytyInfo["stan"] | null>(null);
  const [grupa, setGrupa] = useState<PlanGrupyInfo | null>(null);
  const [start, setStart] = useState(false);

  useEffect(() => {
    let aktualne = true;
    platnosciApi
      .kredyty()
      .then((dane) => {
        if (!aktualne) return;
        setStan(dane.stan);
        setGrupa(dane.grupa ?? null);
        setStart(Boolean(dane.start_dostepny));
      })
      .catch(() => undefined);
    return () => {
      aktualne = false;
    };
  }, []);

  if (start) {
    return (
      <div className="flex flex-nowrap items-center gap-3 border-b border-line/60 bg-raised/70 px-4 py-2 text-sm">
        <span className="min-w-0 truncate text-muted">Zacznij od pierwszego zadania — dostęp startowy już czeka.</span>
      </div>
    );
  }
  if (!stan || stan === "w_porzadku") return null;
  const barwa = stan === "wyczerpany" ? "text-danger" : "text-warning";
  return (
    <div className="flex flex-nowrap items-center gap-3 border-b border-line/60 bg-raised/70 px-4 py-2 text-sm">
      {grupa ? (
        <span className={`min-w-0 truncate ${barwa}`}>
          {OPISY_GRUPY[stan]} Przedłuża go założyciel {zalozycielGrupy(grupa)}.
        </span>
      ) : (
        <>
          <span className={`min-w-0 truncate ${barwa}`}>{OPISY[stan]}</span>
          <button
            type="button"
            onClick={onZmienPlan}
            className="ml-auto shrink-0 rounded-lg bg-accent-fill px-3 py-1.5 text-sm font-medium text-on-accent transition-colors hover:bg-accent-fill-hover"
          >
            Zmień plan
          </button>
        </>
      )}
    </div>
  );
}
