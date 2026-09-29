// Układ paneli okna roboczego: dwa panele z rozdzielaczem albo karty „lewy / prawy”.
//
// Punkty łamania (szerokość okna):
//   ≥ 1280 px    dwa panele obok siebie, najmniej 400 px każdy
//   1024–1279 px dwa panele, najmniej 360 px; powłoka zwija panel rozmów (naZwinieciePaneluRozmow)
//   < 1024 px    karty z nazwami zawartości, przesunięcie palcem przełącza; oba panele
//                pozostają zamontowane, więc ich stan (pole wiadomości, przewinięcie) się zachowuje.
// Kontener każdego panelu ma `container-type: inline-size`, aby moduły układały się według
// szerokości panelu (warianty @md:, @lg:), a nie okna.

import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import {
  granicaProporcji,
  minSzerokoscPanelu,
  nazwaZawartosci,
  ograniczProporcje,
  type AkcjaUkladu,
  type IndeksPanelu,
  type UkladPaneli,
} from "./model";
import { Rozdzielacz } from "./Rozdzielacz";
import { ZawartoscPaneluWidok, type RenderyZawartosci } from "./ZawartoscPaneluWidok";

interface Props {
  uklad: UkladPaneli;
  dispatch: (akcja: AkcjaUkladu) => void;
  rendery?: RenderyZawartosci;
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
  dwa,
  granice,
}: {
  indeks: IndeksPanelu;
  dispatch: Props["dispatch"];
  dwa: boolean;
  granice: Granice;
}) {
  const [otwarte, setOtwarte] = useState(false);
  const zamknij = () => setOtwarte(false);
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
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && zamknij()}>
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
          {dwa && (
            <>
              <button type="button" className={przycisk} onClick={() => wykonaj(proporcja(0.5))}>
                50/50
              </button>
              <button type="button" className={przycisk} onClick={() => wykonaj(proporcja(0.7))}>
                70/30
              </button>
              <button type="button" className={przycisk} onClick={() => wykonaj({ typ: "zamien" })}>
                Zamień panele
              </button>
              <button type="button" className={przycisk} onClick={() => wykonaj({ typ: "zamknij", indeks })}>
                Zamknij panel
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function UkladPaneli({ uklad, dispatch, rendery, szerokoscOkna, naZwinieciePaneluRozmow }: Props) {
  const okno = useSzerokoscOkna(szerokoscOkna);
  const kontener = useRef<HTMLDivElement>(null);
  const [szerokoscKontenera, setSzerokoscKontenera] = useState(okno);
  const dwa = uklad.panele.length === 2;
  const minPanel = minSzerokoscPanelu(okno);
  const karty = dwa && minPanel === null;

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

  const panel = (i: IndeksPanelu, styl?: React.CSSProperties): ReactNode => {
    const zawartosc = uklad.panele[i];
    if (!zawartosc) return null;
    const aktywny = uklad.aktywny === i;
    const ukryty = karty && !aktywny;
    return (
      <section
        key={i}
        aria-label={`Panel ${i === 0 ? "lewy" : "prawy"}: ${nazwaZawartosci(zawartosc)}`}
        data-panel={i}
        data-aktywny={aktywny || undefined}
        hidden={ukryty}
        style={{ containerType: "inline-size", ...styl }}
        onPointerDownCapture={() => dwa && !aktywny && dispatch({ typ: "przenies-fokus", cel: i })}
        onFocusCapture={() => dwa && !aktywny && dispatch({ typ: "przenies-fokus", cel: i })}
        className={`flex min-h-0 min-w-0 flex-col overflow-hidden bg-app ${
          dwa && aktywny ? "outline-2 -outline-offset-2 outline-focus-ring" : ""
        } ${ukryty ? "" : "flex-1"}`}
      >
        {dwa && !karty && (
          <div className="flex h-9 flex-none items-center justify-between border-b border-line px-3">
            <span className="truncate text-xs font-medium text-muted">{nazwaZawartosci(zawartosc)}</span>
            <MenuPanelu indeks={i} dispatch={dispatch} dwa={dwa} granice={granice} />
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-auto">
          <ZawartoscPaneluWidok zawartosc={zawartosc} rendery={rendery} />
        </div>
      </section>
    );
  };

  if (!dwa) {
    return <div className="flex h-full min-h-0 min-w-0 flex-1">{panel(0)}</div>;
  }

  if (karty) {
    return (
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col" onTouchStart={naDotykStart} onTouchEnd={naDotykKoniec}>
        <div role="tablist" aria-label="Panele" className="flex flex-none items-stretch border-b border-line">
          {([0, 1] as const).map((i) => {
            const wybrany = uklad.aktywny === i;
            return (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={wybrany}
                aria-label={`${i === 0 ? "Lewy" : "Prawy"}: ${nazwaZawartosci(uklad.panele[i]!)}`}
                onClick={() => dispatch({ typ: "przenies-fokus", cel: i })}
                className={`min-h-11 min-w-0 flex-1 truncate border-b-2 px-3 text-sm ${
                  wybrany ? "border-accent text-fg" : "border-transparent text-muted"
                }`}
              >
                {nazwaZawartosci(uklad.panele[i]!)}
              </button>
            );
          })}
        </div>
        <div className="flex min-h-0 min-w-0 flex-1">
          {panel(0)}
          {panel(1)}
        </div>
      </div>
    );
  }

  return (
    <div ref={kontener} className="flex h-full min-h-0 min-w-0 flex-1" data-uklad="dwa">
      {panel(0, { flex: `0 0 ${proporcjaWidoczna * 100}%` })}
      <Rozdzielacz proporcja={proporcjaWidoczna} min={granice.min} max={granice.max} kontener={kontener} naZmiane={ustawProporcje} />
      {panel(1)}
    </div>
  );
}
