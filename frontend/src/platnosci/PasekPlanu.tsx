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
import { data, platnosciApi, zalozycielGrupy, type KredytyInfo, type PlanGrupyInfo, type SubskrypcjaInfo } from "./api";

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

/** Zdanie o odnowieniu (albo końcu) płatnego planu; puste, gdy nie ma daty okresu. */
export function zdanieOdnowienia(subskrypcja: Pick<SubskrypcjaInfo, "okres_do" | "anuluj_na_koniec" | "ma_platny_plan"> | null): string {
  if (!subskrypcja?.ma_platny_plan || !subskrypcja.okres_do) return "";
  const kiedy = data(subskrypcja.okres_do);
  return subskrypcja.anuluj_na_koniec ? ` Plan kończy się ${kiedy}.` : ` Odnowienie: ${kiedy}.`;
}

export function PasekPlanu({ onZmienPlan }: { onZmienPlan: () => void }) {
  const [stan, setStan] = useState<KredytyInfo["stan"] | null>(null);
  const [grupa, setGrupa] = useState<PlanGrupyInfo | null>(null);
  const [start, setStart] = useState(false);
  const [procent, setProcent] = useState<number | null>(null);
  const [subskrypcja, setSubskrypcja] = useState<SubskrypcjaInfo | null>(null);

  useEffect(() => {
    let aktualne = true;
    platnosciApi
      .kredyty()
      .then((dane) => {
        if (!aktualne) return;
        setStan(dane.stan);
        setGrupa(dane.grupa ?? null);
        setStart(Boolean(dane.start_dostepny));
        setProcent(procentZuzycia(dane.zuzycie));
        // Data odnowienia ma sens tylko wtedy, gdy pasek w ogóle się pokaże.
        if (dane.stan !== "w_porzadku" && !dane.grupa) {
          platnosciApi
            .subskrypcja()
            .then((sub) => aktualne && setSubskrypcja(sub))
            .catch(() => undefined);
        }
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
        <span className={`min-w-0 ${barwa}`}>
          {OPISY_GRUPY[stan]}
          {procent !== null && ` Wykorzystano ${procent}%.`} Przedłuża go założyciel {zalozycielGrupy(grupa)}.
        </span>
      ) : (
        <>
          <span className={`min-w-0 ${barwa}`}>
            {OPISY[stan]}
            {procent !== null && ` Wykorzystano ${procent}%.`}
            {zdanieOdnowienia(subskrypcja)}
          </span>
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
