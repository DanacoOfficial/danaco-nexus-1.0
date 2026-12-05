// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/layout-panels.tsx
// Responsibility:   Implements layout-panels.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Układ paneli okna roboczego: dwa panele z rozdzielaczem albo karty „lewy / prawy”.
//
// Punkty łamania (szerokość okna):
//   ≥ 1280 px    dwa panele obok siebie, najmniej 400 px każdy
//   1024–1279 px dwa panele, najmniej 360 px; powłoka zwija panel rozmów (naZwinieciePaneluRozmow)
//   < 1024 px    karty z nazwami zawartości, przesunięcie palcem przełącza; oba panele
//                pozostają zamontowane, więc ich stan (pole wiadomości, przewinięcie) się zachowuje.
// Kontener każdego panelu ma `container-type: inline-size`, aby moduły układały się według
// szerokości panelu (warianty @md:, @lg:), a nie okna.

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from "react";
import {
  granicaProporcji,
  minSzerokoscPanelu,
  nazwaZawartosci,
  ograniczProporcje,
  type AkcjaUkladu,
  type IndeksPanelu,
  type UkladPaneli,
  type ZawartoscPanelu,
} from "./model";
import { Rozdzielacz } from "./splitter";
import { ZawartoscPaneluWidok, type RenderyZawartosci } from "./content-panel-view";

/** Położenie panelu w układzie – dla zawartości, która zależy od tego, czy jest w panelu aktywnym. */
export interface InfoPanelu {
  indeks: IndeksPanelu;
  aktywny: boolean;
  /** Okno ma dwa panele (także jako karty). */
  dwa: boolean;
  /** Panel ma własny pasek z nazwą i menu (dwa panele obok siebie); na kartach nazwę niosą karty. */
  pasek: boolean;
  /** Dwa panele jako karty (okno węższe niż 1024 px): widoczny jest tylko panel aktywny. */
  karty: boolean;
}

const KontekstPanelu = createContext<InfoPanelu | null>(null);

/** Położenie panelu, w którym renderuje się zawartość; null poza układem paneli. */
export function useInfoPanelu(): InfoPanelu | null {
  return useContext(KontekstPanelu);
}

interface Props {
  uklad: UkladPaneli;
  dispatch: (akcja: AkcjaUkladu) => void;
  rendery?: RenderyZawartosci;
  /** Nazwa zawartości na pasku panelu i na karcie (na przykład tytuł rozmowy); brak = nazwa z modelu. */
  nazwa?: (zawartosc: ZawartoscPanelu, indeks: IndeksPanelu) => string | undefined;
  /** Element na początku paska lewego panelu (na przykład przycisk powrotu panelu rozmów). */
  naPoczatkuPaska?: ReactNode;
  /** Szerokość okna; domyślnie window.innerWidth (śledzona przy zmianie rozmiaru). */
  szerokoscOkna?: number;
  /** Sygnał dla powłoki: przy 1024–1279 px z dwoma panelami panel rozmów ma być zwinięty. */
  naZwinieciePaneluRozmow?: (zwin: boolean) => void;
}

const PRZESUNIECIE_MIN = 60;

function useSzerokoscOkna(nadpisana?: number): number {
  const [szer, setSzer] = useState(() => (typeof window === "undefined" ? 1280 : window.innerWidth));
  useEffect(() => {
    if (nadpisana !== undefined) return;
    const zmiana = () => setSzer(window.innerWidth);
    window.addEventListener("resize", zmiana);
    return () => window.removeEventListener("resize", zmiana);
  }, [nadpisana]);
  return nadpisana ?? szer;
}

interface Granice {
  min: number;
  max: number;
}

function MenuPanelu({
  indeks,
  dispatch,
  granice,
  karty = false,
}: {
  indeks: IndeksPanelu;
  dispatch: Props["dispatch"];
  granice: Granice;
  /** Na kartach nie ma podziału na szerokości, więc menu ma tylko zamianę i zamknięcie. */
  karty?: boolean;
}) {
  const [otwarte, setOtwarte] = useState(false);
  const korzen = useRef<HTMLDivElement>(null);
  const zamknij = () => setOtwarte(false);
  useEffect(() => {
    if (!otwarte) return;
    const poza = (zdarzenie: MouseEvent) => {
      if (!korzen.current?.contains(zdarzenie.target as Node)) setOtwarte(false);
    };
    document.addEventListener("mousedown", poza);
    return () => document.removeEventListener("mousedown", poza);
  }, [otwarte]);
  const wykonaj = (akcja: AkcjaUkladu) => {
    dispatch(akcja);
    zamknij();
  };
  // Proporcja to udział lewego panelu; „70/30” daje 70 % temu panelowi, w którym otwarto menu.
  // Te same granice co rozdzielacz: przycisk nie zwęzi panelu poniżej minimalnej szerokości.
  const proporcja = (udzial: number): AkcjaUkladu => ({
    typ: "ustaw-proporcje",
    wartosc: indeks === 0 ? udzial : 1 - udzial,
    min: granice.min,
    max: granice.max,
  });
  const przycisk =
    "block w-full rounded-sm px-3 py-2 text-left text-sm text-fg hover:bg-hover focus-visible:bg-hover min-h-8";
  return (
    <div ref={korzen} className="relative" onKeyDown={(e) => e.key === "Escape" && zamknij()}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={otwarte}
        aria-label={`Menu panelu ${indeks === 0 ? "lewego" : "prawego"}`}
        onClick={() => setOtwarte((o) => !o)}
        className="grid size-8 place-items-center rounded-sm text-muted hover:bg-hover hover:text-fg"
      >
        <span aria-hidden="true">⋯</span>
      </button>
      {otwarte && (
        <div
          role="group"
          aria-label="Układ paneli"
          className="absolute right-0 top-full z-20 mt-1 w-44 rounded-md border border-line bg-raised p-1 shadow-lg"
        >
          {!karty && (
            <>
              <button type="button" className={przycisk} onClick={() => wykonaj(proporcja(0.5))}>
                50/50
              </button>
              <button type="button" className={przycisk} onClick={() => wykonaj(proporcja(0.7))}>
                70/30
              </button>
            </>
          )}
          <button type="button" className={przycisk} onClick={() => wykonaj({ typ: "zamien" })}>
            Zamień panele
          </button>
          <button type="button" className={przycisk} onClick={() => wykonaj({ typ: "zamknij", indeks })}>
            Zamknij panel
          </button>
        </div>
      )}
    </div>
  );
}

export function UkladPaneli({ uklad, dispatch, rendery, nazwa, naPoczatkuPaska, szerokoscOkna, naZwinieciePaneluRozmow }: Props) {
  const okno = useSzerokoscOkna(szerokoscOkna);
  const kontener = useRef<HTMLDivElement>(null);
  const [szerokoscKontenera, setSzerokoscKontenera] = useState(okno);
  const dwa = uklad.panele.length === 2;
  const minPanel = minSzerokoscPanelu(okno);
  const karty = dwa && minPanel === null;
  const nazwaPanelu = (i: IndeksPanelu) => {
    const z = uklad.panele[i]!;
    return nazwa?.(z, i) || nazwaZawartosci(z);
  };

  useEffect(() => {
    const el = kontener.current;
    setSzerokoscKontenera(el?.getBoundingClientRect().width || okno);
    if (!el || typeof ResizeObserver === "undefined") return;
    const obserwator = new ResizeObserver(([wpis]) => wpis && setSzerokoscKontenera(wpis.contentRect.width));
    obserwator.observe(el);
    return () => obserwator.disconnect();
  }, [okno, dwa, karty]);

  const zwin = dwa && okno >= 1024 && okno < 1280;
  useEffect(() => {
    naZwinieciePaneluRozmow?.(zwin);
  }, [zwin, naZwinieciePaneluRozmow]);

  const granice = granicaProporcji(szerokoscKontenera, minPanel);
  // Zapisana proporcja mogła powstać w szerszym oknie – rysowana jest w bieżących granicach.
  const proporcjaWidoczna = ograniczProporcje(uklad.proporcja, granice.min, granice.max);
  const ustawProporcje = (wartosc: number) => dispatch({ typ: "ustaw-proporcje", wartosc, min: granice.min, max: granice.max });

  const start = useRef<{ x: number; y: number } | null>(null);
  const naDotykStart = (e: TouchEvent) => {
    const t = e.touches[0];
    const cel = e.target as Element;
    start.current = t && !cel.closest?.("pre, textarea, input, [data-nie-przesuwaj]") ? { x: t.clientX, y: t.clientY } : null;
  };
  const naDotykKoniec = (e: TouchEvent) => {
    const t = e.changedTouches[0];
    const s = start.current;
    start.current = null;
    if (!s || !t) return;
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) < PRZESUNIECIE_MIN || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    dispatch({ typ: "przenies-fokus", cel: dx < 0 ? "prawo" : "lewo" });
  };

  const pasek = dwa && !karty;
  const panel = (i: IndeksPanelu, styl?: React.CSSProperties): ReactNode => {
    const zawartosc = uklad.panele[i];
    if (!zawartosc) return null;
    const aktywny = uklad.aktywny === i;
    const ukryty = karty && !aktywny;
    // Rozmowa i moduł przewijają się same (własny nagłówek, pole wiadomości); pozostałe rodzaje
    // przewija panel.
    const wlasnePrzewijanie = zawartosc.rodzaj === "rozmowa" || zawartosc.rodzaj === "modul";
    return (
      <section
        key={i}
        aria-label={dwa ? `Panel ${i === 0 ? "lewy" : "prawy"}: ${nazwaPanelu(i)}` : undefined}
        data-panel={i}
        data-aktywny={aktywny || undefined}
        hidden={ukryty}
        style={{ containerType: dwa ? "inline-size" : undefined, ...styl }}
        onPointerDownCapture={() => dwa && !aktywny && dispatch({ typ: "przenies-fokus", cel: i })}
        onFocusCapture={() => dwa && !aktywny && dispatch({ typ: "przenies-fokus", cel: i })}
        className={`flex min-h-0 min-w-0 flex-col overflow-hidden bg-app ${
          dwa && aktywny ? "outline-2 -outline-offset-2 outline-focus-ring" : ""
        } ${ukryty ? "" : "flex-1"}`}
      >
        {pasek && (
          <div className="flex h-9 flex-none items-center justify-between gap-1 border-b border-line px-3">
            <span className="flex min-w-0 items-center gap-1">
              {i === 0 && naPoczatkuPaska}
              <span className="truncate text-xs font-medium text-muted">{nazwaPanelu(i)}</span>
            </span>
            <MenuPanelu indeks={i} dispatch={dispatch} granice={granice} />
          </div>
        )}
        <div className={`flex min-h-0 flex-1 flex-col ${wlasnePrzewijanie ? "overflow-hidden" : "overflow-auto"}`}>
          <KontekstPaneluDla wartosc={{ indeks: i, aktywny, dwa, pasek, karty }}>
            <ZawartoscPaneluWidok zawartosc={zawartosc} rendery={rendery} />
          </KontekstPaneluDla>
        </div>
      </section>
    );
  };

  // Jedno drzewo dla jednego panelu, dwóch paneli i kart: przejście między nimi nie odmontowuje
  // panelu lewego, więc pole wiadomości i śledzone zadanie zostają.
  return (
    <div
      className="flex h-full min-h-0 min-w-0 flex-1 flex-col"
      onTouchStart={karty ? naDotykStart : undefined}
      onTouchEnd={karty ? naDotykKoniec : undefined}
    >
      {karty && (
        <div className="flex flex-none items-stretch border-b border-line">
          <div role="tablist" aria-label="Panele" className="flex min-w-0 flex-1 items-stretch">
            {([0, 1] as const).map((i) => {
              const wybrany = uklad.aktywny === i;
              return (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={wybrany}
                  aria-label={`${i === 0 ? "Lewy" : "Prawy"}: ${nazwaPanelu(i)}`}
                  onClick={() => dispatch({ typ: "przenies-fokus", cel: i })}
                  className={`min-h-11 min-w-0 flex-1 truncate border-b-2 px-3 text-sm ${
                    wybrany ? "border-accent text-fg" : "border-transparent text-muted"
                  }`}
                >
                  {nazwaPanelu(i)}
                </button>
              );
            })}
          </div>
          <div className="flex flex-none items-center px-1">
            <MenuPanelu indeks={uklad.aktywny} dispatch={dispatch} granice={granice} karty />
          </div>
        </div>
      )}
      <div ref={kontener} className="flex min-h-0 min-w-0 flex-1" data-uklad={dwa ? "dwa" : undefined}>
        {panel(0, pasek ? { flex: `0 0 ${proporcjaWidoczna * 100}%` } : undefined)}
        {pasek && (
          <Rozdzielacz proporcja={proporcjaWidoczna} min={granice.min} max={granice.max} kontener={kontener} naZmiane={ustawProporcje} />
        )}
        {panel(1)}
      </div>
    </div>
  );
}

function KontekstPaneluDla({ wartosc, children }: { wartosc: InfoPanelu; children: ReactNode }) {
  const pamiec = useMemo(() => wartosc, [wartosc.indeks, wartosc.aktywny, wartosc.dwa, wartosc.pasek, wartosc.karty]);
  return <KontekstPanelu.Provider value={pamiec}>{children}</KontekstPanelu.Provider>;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
