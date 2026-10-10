// Renderer zawartości panelu. Rozmowę i moduł podaje powłoka (mają własne, ciężkie zależności
// i stan); plik, terminal i podgląd strony rysują osobne komponenty paneli z tego katalogu.

import type { ReactNode } from "react";
import { PodgladStudia } from "../../components/studio-podglad/PodgladStudia";
import type { ZawartoscPanelu } from "./model";
import { PanelPliku } from "./PanelPliku";
import { PanelPodgladuWww } from "./PanelPodgladuWww";
import { PanelTerminala } from "./PanelTerminala";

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
      return <PanelTerminala zawartosc={zawartosc} />;
    case "plik":
      return <PanelPliku zawartosc={zawartosc} />;
    case "podglad-www":
      return <PanelPodgladuWww zawartosc={zawartosc} />;
    case "podglad-studia":
      return <PodgladStudia />;
  }
}
