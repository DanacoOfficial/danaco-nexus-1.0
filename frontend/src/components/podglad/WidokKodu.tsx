// Widok kodu z wyborem silnika (Monaco na komputerze, CodeMirror 6 na telefonie); oba ładowane na żądanie.

import { lazy, Suspense } from "react";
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

const CodeMirror = lazy(() => import("./KodCodeMirror"));
const Monaco = lazy(() => import("./KodMonaco"));

export function WidokKodu({ silnik, ...reszta }: WlasciwosciWidokuKodu & { silnik: SilnikKodu }) {
  const Silnik = silnik === "monaco" ? Monaco : CodeMirror;
  return (
    <Suspense
      fallback={
        <div className="p-4 text-sm text-muted" role="status">
          Ładowanie edytora…
        </div>
      }
    >
      <Silnik {...reszta} />
    </Suspense>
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
