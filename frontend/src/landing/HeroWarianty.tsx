// Hasła pierwszego ekranu zmieniane w pętli. Wszystkie warianty leżą w jednej komórce siatki,
// więc wysokość bloku jest stała (bez przeskoku układu), a prerender ma w HTML-u pierwszy wariant
// widoczny i pozostałe ukryte przed czytnikami ekranu.

import { useEffect, useState } from "react";

import { useReducedMotion } from "../ui/useReducedMotion";
import { HERO_WARIANTY } from "./tresc";

const CZAS_WARIANTU_MS = 8000;

export function HeroWarianty({ style }: { style?: React.CSSProperties }) {
  const ograniczony = useReducedMotion();
  const [aktywny, ustawAktywny] = useState(0);
  const [wstrzymany, ustawWstrzymany] = useState(false);

  useEffect(() => {
    if (ograniczony || wstrzymany) return;
    const zegar = window.setInterval(() => ustawAktywny((obecny) => (obecny + 1) % HERO_WARIANTY.length), CZAS_WARIANTU_MS);
    return () => window.clearInterval(zegar);
  }, [ograniczony, wstrzymany]);

  return (
    <div
      className="wejscie mt-8"
      style={style}
      onMouseEnter={() => ustawWstrzymany(true)}
      onMouseLeave={() => ustawWstrzymany(false)}
      onFocus={() => ustawWstrzymany(true)}
      onBlur={() => ustawWstrzymany(false)}
    >
      <div className="grid">
        {HERO_WARIANTY.map((wariant, indeks) => (
          <div
            key={wariant.haslo}
            aria-hidden={indeks !== aktywny}
            data-aktywny={indeks === aktywny ? "true" : "false"}
            className={`col-start-1 row-start-1 transition-opacity duration-(--duration-slower) ${
              indeks === aktywny ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            <p className="font-heading text-[clamp(1.75rem,4.2vw,3.25rem)] leading-[1.08] font-bold tracking-tight text-balance">
              {wariant.haslo}
            </p>
            <p className="mt-3 font-heading text-fg/85 text-[clamp(1.25rem,2.6vw,2rem)] leading-tight font-semibold tracking-tight text-balance">
              {wariant.podhaslo}
            </p>
            <p className="mx-auto mt-7 max-w-3xl text-lg leading-relaxed text-muted text-balance">{wariant.akapit}</p>
          </div>
        ))}
      </div>
      <div role="group" aria-label="Hasła Nexusa" className="mt-5 flex justify-center">
        {HERO_WARIANTY.map((wariant, indeks) => (
          <button
            key={wariant.haslo}
            type="button"
            aria-label={`Hasło ${indeks + 1} z ${HERO_WARIANTY.length}`}
            aria-pressed={indeks === aktywny}
            onClick={() => ustawAktywny(indeks)}
            className="grid h-11 w-11 place-items-center rounded-full"
          >
            <span
              className={`block h-2 rounded-full transition-all duration-(--duration-base) ${
                indeks === aktywny ? "w-6 bg-accent" : "w-2 bg-line-strong"
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
