// „Z ruchu powstaje logo Nexusa” z hasłem (plan 5.2, B3): przy wejściu Bramy w kadr znak rysuje
// się momentem `uruchomienie` (intro znaku, 2400 ms), potem zjeżdża w lewo, wordmark „Nexus.”
// pisze się literą po literze, a tytuł i podtytuł Bramy (hasło wariantu 2) wchodzą kaskadą
// (`animacje.css`). Bez skryptu i przy ograniczonym ruchu – kadr końcowy.

import { useEffect, useState } from "react";

import { ZnakRuchu } from "../../ruch";
import { useGra } from "./gra";

const WORDMARK = "Nexus.";
const INTRO_MS = 2400;

export function ZnakZHaslem() {
  const { wezel, gra } = useGra<HTMLDivElement>();
  const [faza, ustawFaze] = useState<"czeka" | "intro" | "haslo">("czeka");

  useEffect(() => {
    if (!gra || faza !== "czeka") return;
    ustawFaze("intro");
  }, [gra, faza]);

  useEffect(() => {
    if (faza !== "intro") return;
    const zegar = window.setTimeout(() => ustawFaze("haslo"), INTRO_MS);
    return () => window.clearTimeout(zegar);
  }, [faza]);

  return (
    <div ref={wezel} className="znak-haslo" data-faza={faza} aria-hidden="true">
      <ZnakRuchu moment={faza === "czeka" ? "spoczynek" : "uruchomienie"} rozmiar={96} />
      <span className="znak-haslo__wordmark aurora-tekst font-heading">
        {[...WORDMARK].map((litera, i) => (
          <span key={i} style={{ "--i": i } as React.CSSProperties}>
            {litera}
          </span>
        ))}
      </span>
    </div>
  );
}
