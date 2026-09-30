// Panel „plik”: podgląd i edycja pliku w oknie roboczym (PodgladPliku).

import type { ZawartoscPanelu } from "./model";

export interface PanelPlikuProps {
  zawartosc: Extract<ZawartoscPanelu, { rodzaj: "plik" }>;
}

export function PanelPliku({ zawartosc }: PanelPlikuProps) {
  return (
    <div className="p-4" data-zaslepka="plik">
      <p className="text-sm font-medium text-fg">{zawartosc.nazwa}</p>
      <p className="mt-1 text-xs text-muted">{zawartosc.mime}</p>
    </div>
  );
}
