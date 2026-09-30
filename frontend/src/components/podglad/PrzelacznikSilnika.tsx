// Przełącznik silnika edytora kodu (rozbudowany Monaco / lekki CodeMirror): edytor pliku i Ustawienia.

import { Select } from "../../ui";
import { OPCJE_SILNIKA, type SilnikKodu } from "./silnikKodu";

export function PrzelacznikSilnika({
  silnik,
  naZmiane,
  className,
  bezOpisow = false,
}: {
  silnik: SilnikKodu;
  naZmiane: (silnik: SilnikKodu) => void;
  className?: string;
  /** W ciasnym pasku narzędzi lista bez objaśnień pod nazwami. */
  bezOpisow?: boolean;
}) {
  return (
    <Select<SilnikKodu>
      label="Silnik edytora kodu"
      hideLabel
      size="sm"
      className={className ?? "w-40"}
      value={silnik}
      onChange={naZmiane}
      options={bezOpisow ? OPCJE_SILNIKA.map(({ value, label }) => ({ value, label })) : OPCJE_SILNIKA}
    />
  );
}
