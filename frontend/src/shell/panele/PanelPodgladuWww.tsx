// Panel „podglad-www”: podgląd strony z inspekcją albo przeglądarka agenta na żywo
// (adres z przedrostkiem `na-zywo:`, kontekstPaneli.tsx).

import type { ZawartoscPanelu } from "./model";

export interface PanelPodgladuWwwProps {
  zawartosc: Extract<ZawartoscPanelu, { rodzaj: "podglad-www" }>;
}

export function PanelPodgladuWww({ zawartosc }: PanelPodgladuWwwProps) {
  return (
    <div className="p-4" data-zaslepka="podglad-www">
      <p className="text-sm font-medium text-fg">Podgląd strony</p>
      <p className="mt-1 break-all text-xs text-muted">{zawartosc.adres}</p>
    </div>
  );
}
