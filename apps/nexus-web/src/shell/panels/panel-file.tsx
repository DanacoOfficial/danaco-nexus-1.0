// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/panel-file.tsx
// Responsibility:   Implements panel-file.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Panel „plik”: podgląd i edycja pliku w oknie roboczym (PodgladPliku). Dla plików rozmowy
// pasek z przełączaniem wyników (Poprzedni / Następny) obok rozmowy, która je wytworzyła.

import { useRef, useState, type KeyboardEvent } from "react";
import { ChevronIcon } from "../../components/icons";
import { PodgladPliku } from "../../components/preview/preview-file";
import type { ZawartoscPanelu } from "./model";
import { useOtwieraniePaneli, zawartoscPlikuRozmowy } from "./context-panels";

export interface PanelPlikuProps {
  zawartosc: Extract<ZawartoscPanelu, { rodzaj: "plik" }>;
}

const POLE_EDYCJI = "input, textarea, select, [contenteditable]:not([contenteditable='false']), .monaco-editor, .cm-editor";

const przycisk =
  "rounded-md border border-line-control bg-raised px-2.5 py-1.5 text-xs font-medium text-fg hover:bg-hover aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

export function PanelPliku({ zawartosc }: PanelPlikuProps) {
  const panele = useOtwieraniePaneli();
  const korzen = useRef<HTMLDivElement>(null);
  const [zmieniony, ustawZmieniony] = useState(false);
  const { zrodlo, przypiety } = zawartosc;

  const wyniki = zrodlo.rodzaj === "plikiRozmow" && panele ? panele.wynikiRozmowy : [];
  const indeks = wyniki.findIndex((plik) => plik.id === zrodlo.kontekst);
  const pasekWynikow = indeks >= 0 && wyniki.length > 1;
  const poprzedni = indeks > 0 ? wyniki[indeks - 1] : null;
  const nastepny = indeks >= 0 && indeks < wyniki.length - 1 ? wyniki[indeks + 1] : null;

  const przejdz = (cel: (typeof wyniki)[number] | null) => {
    if (!cel || !panele || zmieniony) return;
    const nowa = zawartoscPlikuRozmowy(cel);
    // Przypięcie dotyczy panelu, więc zostaje przy przełączaniu wyników.
    panele.otworzTutaj(przypiety && nowa.rodzaj === "plik" ? { ...nowa, przypiety: true } : nowa);
  };

  const przelaczPrzypiecie = () => {
    if (!panele) return;
    panele.otworzTutaj({ ...zawartosc, przypiety: !przypiety });
  };

  const naKlawisz = (zdarzenie: KeyboardEvent<HTMLDivElement>) => {
    if (zdarzenie.defaultPrevented || zdarzenie.altKey || zdarzenie.ctrlKey || zdarzenie.metaKey || zdarzenie.shiftKey) return;
    if (zdarzenie.key !== "ArrowLeft" && zdarzenie.key !== "ArrowRight") return;
    if (!pasekWynikow) return;
    if ((zdarzenie.target as HTMLElement).closest(POLE_EDYCJI)) return;
    zdarzenie.preventDefault();
    przejdz(zdarzenie.key === "ArrowLeft" ? poprzedni : nastepny);
  };

  const powodBlokady = zmieniony ? "Zapisz albo odrzuć zmiany, aby przejść dalej." : undefined;

  return (
    <div ref={korzen} tabIndex={-1} className="flex size-full min-h-0 flex-col outline-none" onKeyDown={naKlawisz}>
      {(pasekWynikow || panele) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-app px-3 py-1.5">
          {pasekWynikow && (
            <div className="flex items-center gap-1" role="group" aria-label="Wyniki rozmowy">
              <button
                type="button"
                className="icon-btn size-8 aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
                aria-label="Poprzedni wynik"
                title={powodBlokady ?? "Poprzedni wynik (←)"}
                aria-disabled={!poprzedni || zmieniony || undefined}
                onClick={() => przejdz(poprzedni)}
              >
                <ChevronIcon size={17} className="rotate-180" />
              </button>
              <span className="min-w-12 text-center text-xs text-muted tabular-nums" aria-live="polite">
                {indeks + 1} z {wyniki.length}
              </span>
              <button
                type="button"
                className="icon-btn size-8 aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
                aria-label="Następny wynik"
                title={powodBlokady ?? "Następny wynik (→)"}
                aria-disabled={!nastepny || zmieniony || undefined}
                onClick={() => przejdz(nastepny)}
              >
                <ChevronIcon size={17} />
              </button>
            </div>
          )}
          {panele && (
            <button
              type="button"
              className={`${przycisk} ml-auto`}
              aria-pressed={przypiety === true}
              title={przypiety ? "Kolejne pliki otworzą się w drugim panelu" : "Zatrzymaj ten plik w panelu"}
              onClick={przelaczPrzypiecie}
            >
              {przypiety ? "Odepnij" : "Przypnij"}
            </button>
          )}
        </div>
      )}
      <div className="min-h-0 flex-1">
        <PodgladPliku
          zrodlo={zrodlo}
          sciezka={zawartosc.sciezka}
          nazwa={zawartosc.nazwa}
          mime={zawartosc.mime}
          naZmiany={ustawZmieniony}
          naDolaczDoRozmowy={panele?.dolaczDoRozmowy}
        />
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
