// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/selection-image.tsx
// Responsibility:   Implements selection-image.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Zaznaczanie obiektu myszką na zdjęciu albo pierwszej klatce filmu.
//
// Właściciel 28 września 2026: obiekt do wycięcia wskazuje człowiek, a nie agent. Kliknięcie
// stawia punkt obiektu, prawy przycisk (albo tryb „Pomiń”) — obszar do pominięcia, a w trybie
// „Ramka” przeciąga się prostokąt wokół obiektu. Współrzędne wracają w pikselach oryginału
// (tych, które dostaje sam3), a nie ekranu. Ten sam element służy karcie w rozmowie
// (prośba agenta, ask_user_selection) i modułowi „Wycinanie”.

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Button } from "../ui";

export type Punkt = [number, number];

export interface Zaznaczenie {
  punkty: Punkt[];
  pominiete: Punkt[];
  ramka: [number, number, number, number] | null;
}

type Tryb = "punkt" | "pomin" | "ramka";

interface Props {
  src: string;
  rodzaj: "zdjecie" | "film";
  szerokosc: number;
  wysokosc: number;
  /** Nazwa przycisku zatwierdzenia („Gotowe”, „Pokaż maskę”). */
  zatwierdz: string;
  zajete?: boolean;
  onZatwierdz: (zaznaczenie: Zaznaczenie) => void;
  onAnuluj?: () => void;
}

const TRYBY: { id: Tryb; etykieta: string }[] = [
  { id: "punkt", etykieta: "Obiekt" },
  { id: "pomin", etykieta: "Pomiń" },
  { id: "ramka", etykieta: "Ramka" },
];

export function ZaznaczanieObrazu({ src, rodzaj, szerokosc, wysokosc, zatwierdz, zajete, onZatwierdz, onAnuluj }: Props) {
  const pole = useRef<HTMLDivElement>(null);
  const [tryb, setTryb] = useState<Tryb>("punkt");
  // Punkty i ramka trzymane w ułamkach 0–1: niezależne od rozmiaru okna, przeliczane przy wysyłce.
  const [punkty, setPunkty] = useState<Punkt[]>([]);
  const [pominiete, setPominiete] = useState<Punkt[]>([]);
  const [ramka, setRamka] = useState<[number, number, number, number] | null>(null);
  const [start, setStart] = useState<Punkt | null>(null);
  const [blad, setBlad] = useState("");

  const ulamek = (event: { clientX: number; clientY: number }): Punkt => {
    const obszar = pole.current?.getBoundingClientRect();
    if (!obszar || !obszar.width || !obszar.height) return [0, 0];
    const x = Math.min(Math.max((event.clientX - obszar.left) / obszar.width, 0), 1);
    const y = Math.min(Math.max((event.clientY - obszar.top) / obszar.height, 0), 1);
    return [x, y];
  };

  const wcisniecie = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (zajete) return;
    setBlad("");
    const punkt = ulamek(event);
    if (tryb === "ramka" && event.button === 0) {
      event.currentTarget.setPointerCapture(event.pointerId);
      setStart(punkt);
      setRamka([punkt[0], punkt[1], punkt[0], punkt[1]]);
      return;
    }
    if (event.button === 2 || tryb === "pomin") setPominiete((lista) => [...lista, punkt]);
    else setPunkty((lista) => [...lista, punkt]);
  };

  const ruch = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!start) return;
    const [x, y] = ulamek(event);
    setRamka([Math.min(start[0], x), Math.min(start[1], y), Math.max(start[0], x), Math.max(start[1], y)]);
  };

  const puszczenie = () => {
    if (!start) return;
    setStart(null);
    setRamka((obecna) => (obecna && obecna[2] - obecna[0] > 0.01 && obecna[3] - obecna[1] > 0.01 ? obecna : null));
  };

  const wyczysc = () => {
    setPunkty([]);
    setPominiete([]);
    setRamka(null);
    setBlad("");
  };

  const naPiksele = ([x, y]: Punkt): Punkt => [
    Math.min(Math.round(x * szerokosc), szerokosc - 1),
    Math.min(Math.round(y * wysokosc), wysokosc - 1),
  ];

  const wyslij = () => {
    if (!punkty.length && !ramka) {
      setBlad("Kliknij obiekt albo narysuj wokół niego ramkę.");
      return;
    }
    onZatwierdz({
      punkty: punkty.map(naPiksele),
      pominiete: pominiete.map(naPiksele),
      ramka: ramka ? [...naPiksele([ramka[0], ramka[1]]), ...naPiksele([ramka[2], ramka[3]])] as Zaznaczenie["ramka"] : null,
    });
  };

  return (
    <div className="space-y-2.5">
      <div
        ref={pole}
        className="relative w-full cursor-crosshair touch-none select-none overflow-hidden rounded-xl border border-line bg-raised"
        style={{ aspectRatio: `${szerokosc} / ${wysokosc}`, maxHeight: "60vh" }}
        onPointerDown={wcisniecie}
        onPointerMove={ruch}
        onPointerUp={puszczenie}
        onContextMenu={(event) => event.preventDefault()}
        aria-label="Obraz do zaznaczenia obiektu"
        role="application"
      >
        {rodzaj === "film" ? (
          <video src={src} muted playsInline preload="auto" className="pointer-events-none h-full w-full object-contain" />
        ) : (
          <img src={src} alt="" draggable={false} className="pointer-events-none h-full w-full object-contain" />
        )}
        {ramka && (
          <div
            className="pointer-events-none absolute border-2 border-dashed border-accent bg-accent-soft/40"
            style={{
              left: `${ramka[0] * 100}%`,
              top: `${ramka[1] * 100}%`,
              width: `${(ramka[2] - ramka[0]) * 100}%`,
              height: `${(ramka[3] - ramka[1]) * 100}%`,
            }}
          />
        )}
        {punkty.map(([x, y], index) => (
          <span
            key={`p${index}`}
            className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-success"
            style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
          />
        ))}
        {pominiete.map(([x, y], index) => (
          <span
            key={`n${index}`}
            className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-danger"
            style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div role="radiogroup" aria-label="Tryb zaznaczania" className="flex gap-1">
          {TRYBY.map((pozycja) => (
            <button
              key={pozycja.id}
              type="button"
              role="radio"
              aria-checked={tryb === pozycja.id}
              onClick={() => setTryb(pozycja.id)}
              className={`rounded-lg border px-2.5 py-1 ${
                tryb === pozycja.id ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:text-fg"
              }`}
            >
              {pozycja.etykieta}
            </button>
          ))}
        </div>
        <Button variant="secondary" size="sm" onClick={wyczysc}>
          Wyczyść
        </Button>
        <span className="flex-1 text-xs text-muted">
          Obiekt: {punkty.length} · pominięte: {pominiete.length}
          {ramka ? " · ramka" : ""}
        </span>
        {onAnuluj && (
          <Button variant="ghost" size="sm" onClick={onAnuluj} disabled={zajete}>
            Anuluj
          </Button>
        )}
        <Button
          variant="primary"
          size="sm"
          onClick={wyslij}
          disabled={zajete}
        >
          {zajete ? "Wysyłam…" : zatwierdz}
        </Button>
      </div>
      {blad && (
        <p className="text-xs text-danger" role="alert">
          {blad}
        </p>
      )}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
