// Panel „terminal”: powłoka w piaskownicy serwera (karty, samouczek, wykaz poleceń) w oknie roboczym.

import { TerminalPowloki } from "../../terminal";
import type { ZawartoscPanelu } from "./model";

export interface PanelTerminalaProps {
  zawartosc: Extract<ZawartoscPanelu, { rodzaj: "terminal" }>;
}

export function PanelTerminala({ zawartosc }: PanelTerminalaProps) {
  return zawartosc.projekt ? (
    <TerminalPowloki projekt={zawartosc.projekt} />
  ) : (
    <p className="p-4 text-sm text-muted">Wybierz projekt, aby otworzyć terminal.</p>
  );
}
