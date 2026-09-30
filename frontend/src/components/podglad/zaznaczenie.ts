// Zaznaczenie fragmentu w edytorze kodu: opis dla paska „Dołącz do rozmowy” / „Kopiuj” i treść dołączana do rozmowy.

export interface ZaznaczenieKodu {
  tekst: string;
  odWiersza: number;
  doWiersza: number;
}

/** Fragment pliku w postaci gotowej do pola wiadomości: nagłówek z nazwą i wierszami oraz blok kodu. */
export function tekstZaznaczenia(nazwa: string, zaznaczenie: ZaznaczenieKodu, jezyk = ""): string {
  const wiersze =
    zaznaczenie.odWiersza === zaznaczenie.doWiersza
      ? `wiersz ${zaznaczenie.odWiersza}`
      : `wiersze ${zaznaczenie.odWiersza}–${zaznaczenie.doWiersza}`;
  // Ogrodzenie dłuższe od każdego ciągu grawisów wewnątrz fragmentu, żeby blok się nie zamknął przedwcześnie.
  const najdluzszy = Math.max(0, ...(zaznaczenie.tekst.match(/`+/g) ?? []).map((ciag) => ciag.length));
  const ogrodzenie = "`".repeat(Math.max(3, najdluzszy + 1));
  return `Fragment pliku ${nazwa} (${wiersze}):\n${ogrodzenie}${jezyk}\n${zaznaczenie.tekst}\n${ogrodzenie}`;
}
