// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/preview-image.tsx
// Responsibility:   Implements preview-image.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podgląd obrazu: dopasowanie, 100 %, powiększenie kółkiem i gestem, przesuwanie, tło szachownicy, wymiary.
// Obraz (także SVG) trafia wyłącznie do elementu <img> – skrypty SVG się nie wykonują.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import "./preview.css";
import { CEL_DOTYKU } from "./targets-touch";

const MIN = 0.05;
const MAX = 32;

interface Widok {
  s: number;
  x: number;
  y: number;
  dopasowany: boolean;
}

const ogranicz = (s: number) => Math.min(MAX, Math.max(MIN, s));

export function PodgladObrazu({ dane, mime, nazwa }: { dane: ArrayBuffer; mime: string; nazwa: string }) {
  const [adres, ustawAdres] = useState<string | null>(null);
  const [rozmiar, ustawRozmiar] = useState<{ w: number; h: number } | null>(null);
  const [blad, ustawBlad] = useState(false);
  const [widok, ustawWidok] = useState<Widok>({ s: 1, x: 0, y: 0, dopasowany: true });
  const [przesuwanie, ustawPrzesuwanie] = useState(false);
  const scena = useRef<HTMLDivElement>(null);
  const wskazniki = useRef(new Map<number, { x: number; y: number }>());
  const odleglosc = useRef(0);
  const widokRef = useRef(widok);
  widokRef.current = widok;

  useEffect(() => {
    const url = URL.createObjectURL(new Blob([dane], { type: mime }));
    ustawAdres(url);
    ustawRozmiar(null);
    ustawBlad(false);
    return () => URL.revokeObjectURL(url);
  }, [dane, mime]);

  const rozmiarSceny = () => {
    const el = scena.current;
    return { w: el?.clientWidth ?? 0, h: el?.clientHeight ?? 0 };
  };

  const dopasuj = useCallback(() => {
    if (!rozmiar) return;
    const { w, h } = rozmiarSceny();
    const s = w > 0 && h > 0 ? Math.min(w / rozmiar.w, h / rozmiar.h, 1) : 1;
    ustawWidok({ s, x: (w - rozmiar.w * s) / 2, y: (h - rozmiar.h * s) / 2, dopasowany: true });
  }, [rozmiar]);

  const sto = useCallback(() => {
    if (!rozmiar) return;
    const { w, h } = rozmiarSceny();
    ustawWidok({ s: 1, x: (w - rozmiar.w) / 2, y: (h - rozmiar.h) / 2, dopasowany: false });
  }, [rozmiar]);

  useLayoutEffect(() => {
    dopasuj();
  }, [dopasuj]);

  // Przy zmianie rozmiaru sceny obraz w trybie „dopasuj” dopasowuje się ponownie.
  useEffect(() => {
    const el = scena.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const obserwator = new ResizeObserver(() => {
      if (widokRef.current.dopasowany) dopasuj();
    });
    obserwator.observe(el);
    return () => obserwator.disconnect();
  }, [dopasuj]);

  const powieksz = useCallback((czynnik: number, srodekX?: number, srodekY?: number) => {
    ustawWidok((poprzedni) => {
      const { w, h } = rozmiarSceny();
      const px = srodekX ?? w / 2;
      const py = srodekY ?? h / 2;
      const s = ogranicz(poprzedni.s * czynnik);
      const iloraz = s / poprzedni.s;
      return { s, x: px - (px - poprzedni.x) * iloraz, y: py - (py - poprzedni.y) * iloraz, dopasowany: false };
    });
  }, []);

  // Kółko myszy przewija tylko obraz, nie stronę – wymaga nasłuchu nie-pasywnego.
  useEffect(() => {
    const el = scena.current;
    if (!el) return;
    const kolko = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      powieksz(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015)), event.clientX - rect.left, event.clientY - rect.top);
    };
    el.addEventListener("wheel", kolko, { passive: false });
    return () => el.removeEventListener("wheel", kolko);
  }, [powieksz]);

  const wcisniecie = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    wskazniki.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (wskazniki.current.size === 2) {
      const [a, b] = [...wskazniki.current.values()];
      odleglosc.current = Math.hypot(a.x - b.x, a.y - b.y);
    }
    ustawPrzesuwanie(true);
  };

  const ruch = (event: PointerEvent<HTMLDivElement>) => {
    const poprzedni = wskazniki.current.get(event.pointerId);
    if (!poprzedni) return;
    const teraz = { x: event.clientX, y: event.clientY };
    wskazniki.current.set(event.pointerId, teraz);
    if (wskazniki.current.size >= 2) {
      // gest dwoma palcami: powiększenie względem środka między nimi
      const [a, b] = [...wskazniki.current.values()];
      const nowa = Math.hypot(a.x - b.x, a.y - b.y);
      if (odleglosc.current > 0 && nowa > 0) {
        const rect = event.currentTarget.getBoundingClientRect();
        powieksz(nowa / odleglosc.current, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
      }
      odleglosc.current = nowa;
      return;
    }
    const dx = teraz.x - poprzedni.x;
    const dy = teraz.y - poprzedni.y;
    ustawWidok((v) => ({ ...v, x: v.x + dx, y: v.y + dy, dopasowany: false }));
  };

  const puszczenie = (event: PointerEvent<HTMLDivElement>) => {
    wskazniki.current.delete(event.pointerId);
    odleglosc.current = 0;
    if (wskazniki.current.size === 0) ustawPrzesuwanie(false);
  };

  const klawisz = (event: KeyboardEvent<HTMLDivElement>) => {
    const krok = 40;
    if (event.key === "+" || event.key === "=") powieksz(1.25);
    else if (event.key === "-") powieksz(0.8);
    else if (event.key === "0") dopasuj();
    else if (event.key === "1") sto();
    else if (event.key === "ArrowLeft") ustawWidok((v) => ({ ...v, x: v.x + krok, dopasowany: false }));
    else if (event.key === "ArrowRight") ustawWidok((v) => ({ ...v, x: v.x - krok, dopasowany: false }));
    else if (event.key === "ArrowUp") ustawWidok((v) => ({ ...v, y: v.y + krok, dopasowany: false }));
    else if (event.key === "ArrowDown") ustawWidok((v) => ({ ...v, y: v.y - krok, dopasowany: false }));
    else return;
    event.preventDefault();
  };

  const przycisk = `rounded-md border border-line-control bg-raised px-2.5 py-1.5 text-xs font-medium text-fg hover:bg-hover ${CEL_DOTYKU}`;

  return (
    <div className="flex size-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2" role="toolbar" aria-label="Powiększenie obrazu">
        <button type="button" className={przycisk} onClick={dopasuj} aria-pressed={widok.dopasowany}>
          Dopasuj
        </button>
        <button type="button" className={przycisk} onClick={sto}>
          100 %
        </button>
        <button type="button" className={przycisk} onClick={() => powieksz(0.8)} aria-label="Pomniejsz">
          −
        </button>
        <button type="button" className={przycisk} onClick={() => powieksz(1.25)} aria-label="Powiększ">
          +
        </button>
        <span className="ml-1 text-xs text-muted" aria-live="polite">
          {Math.round(widok.s * 100)} %{rozmiar ? ` · ${rozmiar.w} × ${rozmiar.h} px` : ""}
        </span>
      </div>
      <div
        ref={scena}
        className="podglad-obraz podglad-szachownica relative min-h-0 flex-1 overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
        role="group"
        aria-label={`Obraz ${nazwa}. Klawisze plus i minus zmieniają powiększenie, strzałki przesuwają, 0 dopasowuje, 1 ustawia 100 %.`}
        tabIndex={0}
        data-przesuwanie={przesuwanie ? "1" : "0"}
        onPointerDown={wcisniecie}
        onPointerMove={ruch}
        onPointerUp={puszczenie}
        onPointerCancel={puszczenie}
        onKeyDown={klawisz}
        onDoubleClick={() => (widokRef.current.dopasowany ? sto() : dopasuj())}
      >
        {blad ? (
          <p role="alert" className="p-4 text-sm text-fg">
            Nie udało się wyświetlić obrazu. Plik może być uszkodzony.
          </p>
        ) : (
          adres && (
            <img
              src={adres}
              alt={nazwa}
              draggable={false}
              onLoad={(event) => {
                const el = event.currentTarget;
                ustawRozmiar({ w: el.naturalWidth || 1, h: el.naturalHeight || 1 });
              }}
              onError={() => ustawBlad(true)}
              className="absolute top-0 left-0 max-w-none select-none"
              style={{
                width: rozmiar?.w,
                height: rozmiar?.h,
                transformOrigin: "0 0",
                transform: `translate(${widok.x}px, ${widok.y}px) scale(${widok.s})`,
                imageRendering: widok.s > 3 ? "pixelated" : "auto",
                visibility: rozmiar ? "visible" : "hidden",
              }}
            />
          )
        )}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
