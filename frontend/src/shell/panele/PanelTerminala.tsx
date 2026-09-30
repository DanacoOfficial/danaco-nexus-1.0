// Panel „terminal”: terminal w oknie roboczym.

import { Terminal } from "../../modules/kod/Terminal";
import type { ZawartoscPanelu } from "./model";

export interface PanelTerminalaProps {
  zawartosc: Extract<ZawartoscPanelu, { rodzaj: "terminal" }>;
}

export function PanelTerminala({ zawartosc }: PanelTerminalaProps) {
  return zawartosc.projekt ? (
    <Terminal project={zawartosc.projekt} />
  ) : (
    <p className="p-4 text-sm text-muted">Wybierz projekt, aby otworzyć terminal.</p>
  );
}
