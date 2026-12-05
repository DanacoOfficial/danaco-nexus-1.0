// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/content-panel-view.tsx
// Responsibility:   Implements content-panel-view.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Renderer zawartości panelu. Rozmowę i moduł podaje powłoka (mają własne, ciężkie zależności
// i stan); plik, terminal i podgląd strony rysują osobne komponenty paneli z tego katalogu.

import type { ReactNode } from "react";
import { PodgladStudia } from "../../components/studio-preview/preview-studio";
import type { ZawartoscPanelu } from "./model";
import { PanelPliku } from "./panel-file";
import { PanelPodgladuWww } from "./panel-preview-www";
import { PanelTerminala } from "./panel-terminal";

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
    case "preview-www":
      return <PanelPodgladuWww zawartosc={zawartosc} />;
    case "podglad-studia":
      return <PodgladStudia />;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
