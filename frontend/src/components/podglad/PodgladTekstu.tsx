// Podgląd tekstu i kodu: numeracja wierszy, Ctrl+F, zawijanie, podświetlanie składni (tylko odczyt).

import { WidokKodu } from "./WidokKodu";
import type { OpcjeKodu } from "./typy";
import type { JezykKodu } from "./zrodla";

export function PodgladTekstu({
  tekst,
  jezyk,
  nazwa,
  opcje,
}: {
  tekst: string;
  jezyk: JezykKodu;
  nazwa: string;
  opcje: OpcjeKodu;
}) {
  return (
    <div className="size-full min-h-0">
      <WidokKodu
        wartosc={tekst}
        jezyk={jezyk}
        tylkoOdczyt
        zawijanie={opcje.zawijanie}
        silnik={opcje.silnik}
        etykieta={`Treść pliku ${nazwa} (tylko do odczytu)`}
      />
    </div>
  );
}
