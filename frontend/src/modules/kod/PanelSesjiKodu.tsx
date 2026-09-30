// Sesja Kodu jako zawartość panelu okna roboczego: rozmowa w trybie `code` z nazwą projektu.

import type { ZawartoscPanelu } from "../../shell/panele/model";
import { SesjaKodu } from "./SesjaKodu";

export interface PanelSesjiKoduProps {
  zawartosc: Extract<ZawartoscPanelu, { rodzaj: "rozmowa" }>;
  openConversation: (id: string) => void;
}

export function PanelSesjiKodu({ zawartosc, openConversation }: PanelSesjiKoduProps) {
  if (!zawartosc.projekt) return <p className="p-4 text-sm text-muted">Wybierz projekt w module Kod.</p>;
  return (
    <SesjaKodu
      project={zawartosc.projekt}
      onRunFinished={() => undefined}
      openConversation={openConversation}
      startOd={zawartosc.id ? "ostatnia" : "nowa"}
    />
  );
}
