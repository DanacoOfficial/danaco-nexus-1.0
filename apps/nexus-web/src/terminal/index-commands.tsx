// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/index-commands.tsx
// Responsibility:   Implements index-commands.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Lista kontekstowa 50 podstawowych poleceń: przycisk „Polecenia” rozwija
// listę z wyszukiwaniem; każda pozycja ma dymek z opisem po wskazaniu i po fokusie,
// a wybór wstawia tekst polecenia do wiersza poleceń (bez Enter).
//
// Dymek jest rysowany poza przewijaną listą (portal, położenie z getBoundingClientRect):
// dymek z ui/tooltip leży w pozycji bezwzględnej wewnątrz elementu, więc przewijana lista
// obcinałaby go przy krawędzi. Wygląd jest ten sam (klasa ui-dymek, te same tokeny).

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronDownIcon, SearchIcon } from "../ui/icons";
import { cx } from "../ui/types";
import { KATEGORIE, POLECENIA, polecenieDostepne, type Polecenie } from "./commands";

export interface WykazPolecenProps {
  /** Wywoływane po wyborze; komponent nadrzędny wstawia tekst do wiersza i oddaje fokus terminalowi. */
  naWybor: (polecenie: Polecenie) => void;
  /** Programy dostępne w piaskownicy (`GET /api/terminal/polecenia`); null – brak informacji, wszystkie aktywne. */
  dostepne?: ReadonlySet<string> | null;
  className?: string;
}

interface DymekStan {
  /** Polecenie, którego dotyczy dymek – tylko ta pozycja wskazuje go w aria-describedby. */
  polecenie: string;
  tekst: string;
  przyklad: string;
  x: number;
  y: number;
  id: string;
}

function pasuje(polecenie: Polecenie, fraza: string): boolean {
  if (!fraza) return true;
  const nazwaKategorii = KATEGORIE.find((kategoria) => kategoria.id === polecenie.kategoria)?.nazwa ?? "";
  const igla = fraza.toLocaleLowerCase("pl");
  return [polecenie.polecenie, polecenie.opis, polecenie.przyklad, nazwaKategorii].some((pole) => pole.toLocaleLowerCase("pl").includes(igla));
}

function Dymek({ dymek }: { dymek: DymekStan | null }) {
  if (!dymek || typeof document === "undefined") return null;
  return createPortal(
    <span
      id={dymek.id}
      role="tooltip"
      className="ui-dymek pointer-events-none fixed w-max rounded-sm bg-[color:var(--color-neutral-800)] text-[color:var(--color-neutral-50)] shadow-medium"
      style={{
        left: dymek.x,
        top: dymek.y,
        zIndex: "var(--z-tooltip)",
        padding: "var(--space-1) var(--space-2)",
        font: "var(--text-style-caption)",
        maxInlineSize: "var(--layout-tooltip-max)",
      }}
    >
      <span className="block">{dymek.tekst}</span>
      <code className="mt-1 block font-mono text-[color:var(--color-neutral-300)]">{dymek.przyklad}</code>
    </span>,
    document.body,
  );
}

export function WykazPolecen({ naWybor, dostepne = null, className }: WykazPolecenProps) {
  const id = useId();
  const [otwarte, setOtwarte] = useState(false);
  const [fraza, setFraza] = useState("");
  const [dymek, setDymek] = useState<DymekStan | null>(null);
  const korzen = useRef<HTMLDivElement>(null);
  const przycisk = useRef<HTMLButtonElement>(null);
  const szukaj = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLDivElement>(null);

  const widoczne = useMemo(() => POLECENIA.filter((polecenie) => pasuje(polecenie, fraza.trim())), [fraza]);
  const grupy = useMemo(
    () => KATEGORIE.map((kategoria) => ({ ...kategoria, polecenia: widoczne.filter((polecenie) => polecenie.kategoria === kategoria.id) })).filter((grupa) => grupa.polecenia.length > 0),
    [widoczne],
  );

  const zamknij = (oddajFokus: boolean) => {
    setOtwarte(false);
    setDymek(null);
    setFraza("");
    if (oddajFokus) przycisk.current?.focus();
  };

  useEffect(() => {
    if (!otwarte) return;
    szukaj.current?.focus();
    const poza = (zdarzenie: MouseEvent) => {
      if (!korzen.current?.contains(zdarzenie.target as Node)) {
        setOtwarte(false);
        setDymek(null);
        setFraza("");
      }
    };
    document.addEventListener("mousedown", poza);
    return () => document.removeEventListener("mousedown", poza);
  }, [otwarte]);

  const pozycje = (): HTMLElement[] => Array.from(lista.current?.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])') ?? []);

  const pokazDymek = (element: HTMLElement, polecenie: Polecenie) => {
    const ramka = element.getBoundingClientRect();
    const szerokosc = typeof window !== "undefined" ? window.innerWidth : 1024;
    // Dymek obok listy, a gdy nie ma miejsca po prawej – pod pozycją.
    const poPrawej = ramka.right + 296 < szerokosc;
    setDymek({
      polecenie: polecenie.polecenie,
      tekst: polecenie.opis,
      przyklad: polecenie.przyklad,
      x: poPrawej ? ramka.right + 8 : Math.max(8, Math.min(ramka.left, szerokosc - 296)),
      y: poPrawej ? ramka.top : ramka.bottom + 4,
      id: `${id}-dymek`,
    });
  };

  const wybierz = (polecenie: Polecenie) => {
    if (!polecenieDostepne(polecenie, dostepne)) return;
    zamknij(false);
    naWybor(polecenie);
  };

  const wPolu = (zdarzenie: KeyboardEvent<HTMLInputElement>) => {
    if (zdarzenie.key === "ArrowDown") {
      zdarzenie.preventDefault();
      pozycje()[0]?.focus();
    } else if (zdarzenie.key === "Enter") {
      zdarzenie.preventDefault();
      const pierwsze = widoczne.find((polecenie) => polecenieDostepne(polecenie, dostepne));
      if (pierwsze) wybierz(pierwsze);
    }
  };

  const wPozycji = (zdarzenie: KeyboardEvent<HTMLElement>, polecenie: Polecenie) => {
    const wszystkie = pozycje();
    const indeks = wszystkie.indexOf(zdarzenie.currentTarget);
    if (zdarzenie.key === "ArrowDown") {
      zdarzenie.preventDefault();
      wszystkie[Math.min(indeks + 1, wszystkie.length - 1)]?.focus();
    } else if (zdarzenie.key === "ArrowUp") {
      zdarzenie.preventDefault();
      if (indeks <= 0) szukaj.current?.focus();
      else wszystkie[indeks - 1]?.focus();
    } else if (zdarzenie.key === "Home") {
      zdarzenie.preventDefault();
      wszystkie[0]?.focus();
    } else if (zdarzenie.key === "End") {
      zdarzenie.preventDefault();
      wszystkie[wszystkie.length - 1]?.focus();
    } else if (zdarzenie.key === "Enter" || zdarzenie.key === " ") {
      zdarzenie.preventDefault();
      wybierz(polecenie);
    } else if (zdarzenie.key.length === 1 && !zdarzenie.ctrlKey && !zdarzenie.metaKey && !zdarzenie.altKey) {
      // Pisanie na liście przenosi do pola wyszukiwania.
      szukaj.current?.focus();
    }
  };

  return (
    <div
      ref={korzen}
      className={cx("relative inline-flex", className)}
      onKeyDown={(zdarzenie) => {
        if (zdarzenie.key === "Escape" && otwarte) {
          zdarzenie.stopPropagation();
          zamknij(true);
        }
      }}
    >
      <button
        ref={przycisk}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={otwarte}
        aria-controls={otwarte ? `${id}-panel` : undefined}
        onClick={() => (otwarte ? zamknij(false) : setOtwarte(true))}
        className="ui-kontrolka inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-raised px-3 text-sm text-fg hover:bg-hover"
        style={{ minBlockSize: "var(--control-sm)" }}
      >
        Polecenia
        <ChevronDownIcon size={14} />
      </button>

      {otwarte ? (
        <div
          id={`${id}-panel`}
          className="absolute start-0 top-full mt-1 flex flex-col overflow-hidden rounded-lg border border-line bg-raised shadow-medium"
          style={{ zIndex: "var(--z-dropdown)", inlineSize: "min(22rem, calc(100vw - 2rem))", maxBlockSize: "min(26rem, 70vh)" }}
        >
          <label className="flex items-center gap-2 border-b border-line px-3 py-2 text-muted">
            <SearchIcon size={16} />
            <span className="sr-only">Szukaj polecenia</span>
            <input
              ref={szukaj}
              type="search"
              value={fraza}
              onChange={(zdarzenie) => setFraza(zdarzenie.target.value)}
              onKeyDown={wPolu}
              placeholder="Szukaj polecenia lub opisu"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-subtle"
            />
          </label>
          <div ref={lista} role="listbox" aria-label="Podstawowe polecenia terminala" className="overflow-y-auto p-1">
            {grupy.map((grupa) => (
              <div key={grupa.id} role="group" aria-labelledby={`${id}-${grupa.id}`}>
                <p id={`${id}-${grupa.id}`} className="px-2 pb-1 pt-2 text-subtle" style={{ font: "var(--text-style-overline)" }}>
                  {grupa.nazwa}
                </p>
                {grupa.polecenia.map((polecenie) => {
                  const niedostepne = !polecenieDostepne(polecenie, dostepne);
                  return (
                    <div
                      key={polecenie.polecenie}
                      role="option"
                      aria-selected={false}
                      aria-disabled={niedostepne || undefined}
                      aria-describedby={dymek?.polecenie === polecenie.polecenie ? `${id}-dymek` : undefined}
                      tabIndex={niedostepne ? undefined : -1}
                      onClick={() => wybierz(polecenie)}
                      onKeyDown={(zdarzenie) => wPozycji(zdarzenie, polecenie)}
                      onMouseEnter={(zdarzenie) => pokazDymek(zdarzenie.currentTarget, polecenie)}
                      onMouseLeave={() => setDymek(null)}
                      onFocus={(zdarzenie) => pokazDymek(zdarzenie.currentTarget, polecenie)}
                      onBlur={() => setDymek(null)}
                      className={cx(
                        "flex cursor-pointer flex-col rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-hover focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)]",
                        niedostepne ? "cursor-not-allowed text-subtle" : "text-fg hover:bg-hover",
                      )}
                    >
                      <span className="flex items-baseline justify-between gap-3">
                        <code className="font-mono">{polecenie.polecenie}</code>
                        {niedostepne ? <span className="text-xs">niedostępne w tym terminalu</span> : null}
                      </span>
                      {/* Ekrany dotykowe nie mają wskazania, więc opis jest widoczny w pozycji. */}
                      <span className="hidden text-xs text-muted [@media(hover:none)]:block">{polecenie.opis}</span>
                    </div>
                  );
                })}
              </div>
            ))}
            {grupy.length === 0 ? <p className="px-3 py-4 text-sm text-muted">Brak poleceń pasujących do „{fraza}”.</p> : null}
          </div>
        </div>
      ) : null}
      <Dymek dymek={otwarte ? dymek : null} />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
