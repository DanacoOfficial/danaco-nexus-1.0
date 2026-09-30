// Widok kodu z wyborem silnika (Monaco na komputerze, CodeMirror 6 na telefonie); oba ładowane na żądanie.

import { Component, lazy, Suspense, useState, type ReactNode } from "react";
import { useSilnikKodu, type SilnikKodu } from "./silnikKodu";
import type { JezykKodu } from "./zrodla";

export interface WlasciwosciWidokuKodu {
  wartosc: string;
  jezyk: JezykKodu;
  tylkoOdczyt: boolean;
  zawijanie: boolean;
  /** Nazwa dla czytników ekranu (np. nazwa pliku). */
  etykieta: string;
  naZmiane?: (tekst: string) => void;
  /**
   * Tryb edycji: treść z `wartosc` trafia do edytora przy montażu i przy każdej zmianie tej liczby
   * (zewnętrzna podmiana, np. wersja z serwera). Zwykłe pisanie jej nie zmienia, więc opóźnione
   * renderowanie nie cofa wpisanego tekstu. W trybie tylko do odczytu treść podąża za `wartosc`.
   */
  rewizja?: number;
}

const wczytajCodeMirror = () => import("./KodCodeMirror");
const wczytajMonaco = () => import("./KodMonaco");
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

export function WidokKodu({ silnik, ...reszta }: WlasciwosciWidokuKodu & { silnik: SilnikKodu }) {
  const [, ustawProbe] = useState(0);
  const Silnik = silniki[silnik];
  return (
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
          <Silnik {...reszta} />
        </Suspense>
      }
    />
  );
}

/** Przełącznik silnika edytora (Monaco / lekki CodeMirror) z zapamiętaniem wyboru. */
export function PrzelacznikSilnika({ silnik, naZmiane }: { silnik: SilnikKodu; naZmiane: (s: SilnikKodu) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-xs text-muted">
      <span>Edytor</span>
      <select
        className="min-w-28 rounded-md border border-line-control bg-raised py-1 pr-6 pl-2 text-xs text-fg"
        value={silnik}
        onChange={(event) => naZmiane(event.target.value as SilnikKodu)}
        aria-label="Silnik edytora kodu"
      >
        <option value="monaco">Rozbudowany</option>
        <option value="codemirror">Lekki</option>
      </select>
    </label>
  );
}

export { useSilnikKodu };
