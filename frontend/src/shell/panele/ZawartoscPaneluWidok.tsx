// Renderer zawartości panelu. Rozmowę i moduł podaje powłoka (mają własne, ciężkie zależności
// i stan), pozostałe rodzaje rysuje ten plik.
//
// Zaślepki „plik” i „podglad-www” czekają na komponenty podglądu plików i podglądu strony;
// terminal to dziś terminal pomocniczy modułu Kod (po wdrożeniu terminala powłoki – jego widok).

import type { ReactNode } from "react";
import { Terminal } from "../../modules/kod/Terminal";
import type { ZawartoscPanelu } from "./model";

export interface RenderyZawartosci {
  rozmowa?: (z: Extract<ZawartoscPanelu, { rodzaj: "rozmowa" }>) => ReactNode;
  modul?: (z: Extract<ZawartoscPanelu, { rodzaj: "modul" }>) => ReactNode;
}

function Komunikat({ tekst }: { tekst: string }) {
  return <p className="p-4 text-sm text-muted">{tekst}</p>;
}

export function ZawartoscPaneluWidok({ zawartosc, rendery }: { zawartosc: ZawartoscPanelu; rendery?: RenderyZawartosci }) {
  switch (zawartosc.rodzaj) {
    case "rozmowa":
      return <>{rendery?.rozmowa?.(zawartosc) ?? <Komunikat tekst="Rozmowa" />}</>;
    case "modul":
      return <>{rendery?.modul?.(zawartosc) ?? <Komunikat tekst={`Moduł: ${zawartosc.modul}`} />}</>;
    case "terminal":
      return zawartosc.projekt ? (
        <Terminal project={zawartosc.projekt} />
      ) : (
        <Komunikat tekst="Wybierz projekt, aby otworzyć terminal." />
      );
    case "plik":
      // Zaślepka do czasu podglądu plików (PodgladPliku).
      return (
        <div className="p-4" data-zaslepka="plik">
          <p className="text-sm font-medium text-fg">{zawartosc.nazwa}</p>
          <p className="mt-1 text-xs text-muted">{zawartosc.mime}</p>
        </div>
      );
    case "podglad-www":
      // Zaślepka do czasu podglądu strony (PodgladWww).
      return (
        <div className="p-4" data-zaslepka="podglad-www">
          <p className="text-sm font-medium text-fg">Podgląd strony</p>
          <p className="mt-1 break-all text-xs text-muted">{zawartosc.adres}</p>
        </div>
      );
  }
}
