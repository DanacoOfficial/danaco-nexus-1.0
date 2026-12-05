// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/selection.ts
// Responsibility:   Implements selection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
