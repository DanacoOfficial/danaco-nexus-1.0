// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/seller.ts
// Responsibility:   Implements seller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Dane sprzedawcy i usługodawcy — jedno źródło dla interfejsu: stopka strony produktu i portalu
// (także pod /portal/cennik), a dokumenty prawne i kontakt są w Nexus Home.
//
// Wiadomości e-mail składa serwer i bierze te same dane z konfiguracji: `DANACO_NEXUS_1_PORTAL_COMPANY_NAME`,
// `DANACO_NEXUS_1_PORTAL_COMPANY_ADDRESS` i `DANACO_NEXUS_1_PORTAL_COMPANY_REGISTRY` (docs/architecture/nexus/portal/README.md). Zmiana tutaj
// wymaga tej samej zmiany w konfiguracji produkcji i przedsionka — inaczej stopka wiadomości
// i stopka strony powiedzą co innego.

export interface DaneSprzedawcy {
  nazwa: string;
  ulica: string;
  kodPocztowy: string;
  miejscowosc: string;
  /** Miejscowość siedziby w miejscowniku — do zdania „z siedzibą w …”. */
  siedzibaMiejscownik: string;
  krs: string;
  nip: string;
  regon: string;
  /** Sąd rejestrowy z odpisu KRS. Pusty nie trafia na stronę. */
  sadRejestrowy: string;
  /** Wysokość kapitału zakładowego z odpisu KRS (art. 206 KSH). Pusta nie trafia na stronę. */
  kapitalZakladowy: string;
  poczta: string;
}

/** Dane potwierdzone przez właściciela; sąd rejestrowy i kapitał zakładowy z odpisu aktualnego KRS
 * (wymóg art. 206 KSH w danych spółki na stronie). */
export const SPRZEDAWCA: DaneSprzedawcy = {
  nazwa: "Danaco Holding Group Sp. z o.o.",
  ulica: "ul. Gen. J. Hallera 81",
  kodPocztowy: "43-400",
  miejscowosc: "Cieszyn",
  siedzibaMiejscownik: "Cieszynie",
  krs: "0000882447",
  nip: "5482734802",
  regon: "388115432",
  sadRejestrowy: "Sąd Rejonowy w Bielsku-Białej, VIII Wydział Gospodarczy KRS",
  kapitalZakladowy: "555 000,00 zł",
  poczta: "support@danaco-nexus.pl",
};

/** Twarda spacja między oznaczeniem a numerem: „KRS” nie zostaje sam na końcu wiersza. */
const NBSP = " ";

/** Adres siedziby jednym ciągiem: „ul. Gen. J. Hallera 81, 43-400 Cieszyn”. */
export function adresSiedziby(dane: DaneSprzedawcy = SPRZEDAWCA): string {
  return `${dane.ulica}, ${dane.kodPocztowy}${NBSP}${dane.miejscowosc}`;
}

/** Oznaczenia rejestrowe w kolejności KRS, NIP, REGON, potem sąd i kapitał, jeśli są znane. */
export function oznaczeniaRejestrowe(dane: DaneSprzedawcy = SPRZEDAWCA): string[] {
  const oznaczenia = [`KRS${NBSP}${dane.krs}`, `NIP${NBSP}${dane.nip}`, `REGON${NBSP}${dane.regon}`];
  if (dane.sadRejestrowy) oznaczenia.push(dane.sadRejestrowy);
  if (dane.kapitalZakladowy) oznaczenia.push(`kapitał zakładowy ${dane.kapitalZakladowy}`);
  return oznaczenia;
}

/** Pełny wiersz danych: firma, adres siedziby i oznaczenia rejestrowe. */
export function wierszSprzedawcy(dane: DaneSprzedawcy = SPRZEDAWCA): string {
  return [`${dane.nazwa}, ${adresSiedziby(dane)}`, ...oznaczeniaRejestrowe(dane)].join(" · ");
}

/** Akapit do regulaminu i polityki prywatności: siedziba, rejestr, NIP i REGON; sąd i kapitał, gdy są znane. */
export function zdanieRejestrowe(dane: DaneSprzedawcy = SPRZEDAWCA): string {
  const sad = dane.sadRejestrowy ? ` prowadzonego przez ${dane.sadRejestrowy},` : "";
  const kapital = dane.kapitalZakladowy ? `, kapitał zakładowy ${dane.kapitalZakladowy}` : "";
  return (
    `Siedziba: ${adresSiedziby(dane)}. Spółka wpisana do rejestru przedsiębiorców Krajowego Rejestru ` +
    `Sądowego${sad} pod numerem KRS${NBSP}${dane.krs}; NIP${NBSP}${dane.nip}, REGON${NBSP}${dane.regon}${kapital}.`
  );
}

/** Cyfry kontrolne numerów z rejestru — literówka w NIP albo REGON psuje fakturę i zaufanie. */
export function nipPoprawny(nip: string): boolean {
  if (!/^\d{10}$/.test(nip)) return false;
  const wagi = [6, 5, 7, 2, 3, 4, 5, 6, 7];
  const suma = wagi.reduce((acc, waga, i) => acc + waga * Number(nip[i]), 0);
  return suma % 11 === Number(nip[9]);
}

export function regonPoprawny(regon: string): boolean {
  if (!/^\d{9}$/.test(regon)) return false;
  const wagi = [8, 9, 2, 3, 4, 5, 6, 7];
  const reszta = wagi.reduce((acc, waga, i) => acc + waga * Number(regon[i]), 0) % 11;
  return (reszta === 10 ? 0 : reszta) === Number(regon[8]);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
