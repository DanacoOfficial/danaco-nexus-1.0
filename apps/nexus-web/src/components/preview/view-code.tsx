// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/view-code.tsx
// Responsibility:   Implements view-code.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Widok kodu z wyborem silnika (Monaco na komputerze, CodeMirror 6 na telefonie); oba ładowane na żądanie.

import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { kopiujDoSchowka } from "./clipboard";
import { useSilnikKodu, type SilnikKodu } from "./engine-code";
import type { ZaznaczenieKodu } from "./selection";
import type { JezykKodu } from "./sources";
import { CEL_DOTYKU } from "./targets-touch";

export interface WlasciwosciWidokuKodu {
  wartosc: string;
  jezyk: JezykKodu;
  tylkoOdczyt: boolean;
  zawijanie: boolean;
  /** Nazwa dla czytników ekranu (na przykład nazwa pliku). */
  etykieta: string;
  naZmiane?: (tekst: string) => void;
  /**
   * Tryb edycji: treść z `wartosc` trafia do edytora przy montażu i przy każdej zmianie tej liczby
   * (zewnętrzna podmiana, np. wersja z serwera). Zwykłe pisanie jej nie zmienia, więc opóźnione
   * renderowanie nie cofa wpisanego tekstu. W trybie tylko do odczytu treść podąża za `wartosc`.
   */
  rewizja?: number;
  /** Zgłasza zaznaczony fragment (albo `null` po jego odznaczeniu). Podpina WidokKodu. */
  naZaznaczenie?: (zaznaczenie: ZaznaczenieKodu | null) => void;
}

/** Widok kodu z paskiem zaznaczenia: „Kopiuj” zawsze, „Dołącz do rozmowy” gdy host je podpina. */
type WlasciwosciWidoku = Omit<WlasciwosciWidokuKodu, "naZaznaczenie"> & {
  silnik: SilnikKodu;
  naDolaczZaznaczenie?: (zaznaczenie: ZaznaczenieKodu) => void;
};

const wczytajCodeMirror = () => import("./code-code-mirror");
const wczytajMonaco = () => import("./code-monaco");
const silniki = { codemirror: lazy(wczytajCodeMirror), monaco: lazy(wczytajMonaco) };

/** Po nieudanym wczytaniu `lazy` zapamiętuje błąd, więc ponowna próba wymaga nowego komponentu. */
function odswiezSilnik(silnik: SilnikKodu): void {
  silniki[silnik] = lazy(silnik === "monaco" ? wczytajMonaco : wczytajCodeMirror);
}

/** Nieudane wczytanie silnika (brak sieci, nowa wersja aplikacji): komunikat i ponowna próba zamiast pustej ramki. */
class GranicaSilnika extends Component<{ silnik: SilnikKodu; dzieci: ReactNode; naPonow: () => void }, { blad: boolean }> {
  state = { blad: false };
  static getDerivedStateFromError() {
    return { blad: true };
  }
  componentDidUpdate(poprzednie: { silnik: SilnikKodu }) {
    if (poprzednie.silnik !== this.props.silnik && this.state.blad) this.setState({ blad: false });
  }
  render() {
    if (!this.state.blad) return this.props.dzieci;
    return (
      <div role="alert" className="p-4 text-sm text-fg">
        <p>Nie udało się wczytać edytora. Sprawdź połączenie i spróbuj ponownie.</p>
        <button
          type="button"
          className="mt-3 rounded-md border border-line-control bg-raised px-3 py-1.5 text-sm font-medium text-fg hover:bg-hover"
          onClick={() => {
            this.props.naPonow();
            this.setState({ blad: false });
          }}
        >
          Spróbuj ponownie
        </button>
      </div>
    );
  }
}

export function WidokKodu({ silnik, naDolaczZaznaczenie, ...reszta }: WlasciwosciWidoku) {
  const [, ustawProbe] = useState(0);
  const Silnik = silniki[silnik];
  const [zaznaczenie, ustawZaznaczenie] = useState<ZaznaczenieKodu | null>(null);
  const [status, ustawStatus] = useState("");
  const pusty = useRef(true);
  pusty.current = zaznaczenie === null;

  // Nowy edytor startuje bez zaznaczenia.
  useEffect(() => {
    ustawZaznaczenie(null);
    ustawStatus("");
  }, [silnik]);

  const naZaznaczenie = useCallback((nowe: ZaznaczenieKodu | null) => {
    if (nowe === null && pusty.current) return;
    ustawZaznaczenie(nowe);
    ustawStatus("");
  }, []);

  const przycisk = `rounded-md border border-line-control bg-raised px-2.5 py-1 text-xs font-medium text-fg hover:bg-hover ${CEL_DOTYKU}`;
  return (
    <div className="flex size-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">
        <GranicaSilnika
          silnik={silnik}
          naPonow={() => {
            odswiezSilnik(silnik);
            ustawProbe((n) => n + 1);
          }}
          dzieci={
            <Suspense
              fallback={
                <div className="p-4 text-sm text-muted" role="status">
                  Ładowanie edytora…
                </div>
              }
            >
              <Silnik {...reszta} naZaznaczenie={naZaznaczenie} />
            </Suspense>
          }
        />
      </div>
      {zaznaczenie && (
        <div role="toolbar" aria-label="Zaznaczony fragment" className="flex flex-wrap items-center gap-2 border-t border-line bg-side px-3 py-1.5">
          <span className="text-xs text-muted" data-testid="opis-zaznaczenia">
            Zaznaczono {zaznaczenie.tekst.length} zn.
          </span>
          {naDolaczZaznaczenie && (
            <button
              type="button"
              className={przycisk}
              onClick={() => {
                naDolaczZaznaczenie(zaznaczenie);
                ustawStatus("Dołączono do rozmowy.");
              }}
            >
              Dołącz do rozmowy
            </button>
          )}
          <button
            type="button"
            className={przycisk}
            onClick={async () => ustawStatus((await kopiujDoSchowka(zaznaczenie.tekst)) ? "Skopiowano." : "Nie udało się skopiować.")}
          >
            Kopiuj
          </button>
          <span role="status" aria-live="polite" className="text-xs text-muted">
            {status}
          </span>
        </div>
      )}
    </div>
  );
}

export { PrzelacznikSilnika } from "./switch-engine";
export { useSilnikKodu };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
