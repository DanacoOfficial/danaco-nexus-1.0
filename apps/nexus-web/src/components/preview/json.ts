// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/json.ts
// Responsibility:   Implements json.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Analiza JSON z dokładnym położeniem błędu (wiersz i kolumna liczone od 1).

export interface BladJson {
  wiersz: number;
  kolumna: number;
  komunikat: string;
}

export type WynikJson = { ok: true; wartosc: unknown } | ({ ok: false } & BladJson);

/** Przelicza przesunięcie w tekście na wiersz i kolumnę (\r\n, \n i \r kończą wiersz). */
export function polozenie(tekst: string, przesuniecie: number): { wiersz: number; kolumna: number } {
  let wiersz = 1;
  let poczatek = 0;
  for (let i = 0; i < przesuniecie && i < tekst.length; i++) {
    const znak = tekst[i];
    if (znak === "\n" || (znak === "\r" && tekst[i + 1] !== "\n")) {
      wiersz++;
      poczatek = i + 1;
    }
  }
  return { wiersz, kolumna: przesuniecie - poczatek + 1 };
}

class BladSkladni extends Error {
  constructor(
    public przesuniecie: number,
    message: string,
  ) {
    super(message);
  }
}

const SPACJE = new Set([" ", "\t", "\n", "\r"]);

/** Ścisły walidator RFC 8259 – zwraca miejsce pierwszego błędu. */
function sprawdz(tekst: string): void {
  let i = 0;
  const opis = (znak: string | undefined) => (znak === undefined ? "koniec danych" : `znak „${znak}”`);
  const pomin = () => {
    while (i < tekst.length && SPACJE.has(tekst[i])) i++;
  };
  const oczekuj = (znak: string) => {
    if (tekst[i] !== znak) throw new BladSkladni(i, `Oczekiwano „${znak}”, a jest ${opis(tekst[i])}.`);
    i++;
  };
  const napis = () => {
    oczekuj('"');
    for (;;) {
      const znak = tekst[i];
      if (znak === undefined) throw new BladSkladni(i, "Napis nie ma zamknięcia (brakuje „\"”).");
      if (znak === '"') {
        i++;
        return;
      }
      if (znak < " ") throw new BladSkladni(i, "Znak sterujący w napisie – użyj sekwencji ucieczki, np. „\\n”.");
      if (znak === "\\") {
        const nastepny = tekst[i + 1];
        if (nastepny === "u") {
          if (!/^[0-9a-fA-F]{4}$/.test(tekst.slice(i + 2, i + 6))) throw new BladSkladni(i, "Niepoprawna sekwencja „\\u”.");
          i += 6;
        } else if (nastepny !== undefined && '"\\/bfnrt'.includes(nastepny)) {
          i += 2;
        } else {
          throw new BladSkladni(i, "Niepoprawna sekwencja ucieczki w napisie.");
        }
      } else {
        i++;
      }
    }
  };
  const liczba = () => {
    const wzor = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    wzor.lastIndex = i;
    const wynik = wzor.exec(tekst);
    if (!wynik) throw new BladSkladni(i, `Niepoprawna liczba (${opis(tekst[i])}).`);
    i += wynik[0].length;
  };
  const wartosc = (glebokosc: number) => {
    if (glebokosc > 500) throw new BladSkladni(i, "Zbyt głębokie zagnieżdżenie.");
    pomin();
    const znak = tekst[i];
    if (znak === "{") {
      i++;
      pomin();
      if (tekst[i] === "}") {
        i++;
        return;
      }
      for (;;) {
        pomin();
        if (tekst[i] !== '"') throw new BladSkladni(i, `Oczekiwano nazwy pola w cudzysłowie, a jest ${opis(tekst[i])}.`);
        napis();
        pomin();
        oczekuj(":");
        wartosc(glebokosc + 1);
        pomin();
        if (tekst[i] === ",") {
          i++;
          continue;
        }
        if (tekst[i] === "}") {
          i++;
          return;
        }
        throw new BladSkladni(i, `Oczekiwano „,” lub „}”, a jest ${opis(tekst[i])}.`);
      }
    }
    if (znak === "[") {
      i++;
      pomin();
      if (tekst[i] === "]") {
        i++;
        return;
      }
      for (;;) {
        wartosc(glebokosc + 1);
        pomin();
        if (tekst[i] === ",") {
          i++;
          continue;
        }
        if (tekst[i] === "]") {
          i++;
          return;
        }
        throw new BladSkladni(i, `Oczekiwano „,” lub „]”, a jest ${opis(tekst[i])}.`);
      }
    }
    if (znak === '"') return napis();
    for (const slowo of ["true", "false", "null"]) {
      if (tekst.startsWith(slowo, i)) {
        i += slowo.length;
        return;
      }
    }
    if (znak === "-" || (znak !== undefined && znak >= "0" && znak <= "9")) return liczba();
    throw new BladSkladni(i, `Oczekiwano wartości, a jest ${opis(znak)}.`);
  };
  wartosc(0);
  pomin();
  if (i < tekst.length) throw new BladSkladni(i, `Nieoczekiwane dane po końcu dokumentu (${opis(tekst[i])}).`);
}

export function analizujJson(tekst: string): WynikJson {
  // Znacznik kolejności bajtów na początku nie jest częścią składni.
  const czysty = tekst.startsWith("﻿") ? tekst.slice(1) : tekst;
  const przesuniecieBom = tekst.length - czysty.length;
  try {
    return { ok: true, wartosc: JSON.parse(czysty) };
  } catch {
    try {
      sprawdz(czysty);
      return { ok: false, wiersz: 1, kolumna: 1, komunikat: "Niepoprawny dokument JSON." };
    } catch (blad) {
      if (blad instanceof BladSkladni) {
        const { wiersz, kolumna } = polozenie(czysty, blad.przesuniecie);
        return { ok: false, wiersz, kolumna: wiersz === 1 ? kolumna + przesuniecieBom : kolumna, komunikat: blad.message };
      }
      return { ok: false, wiersz: 1, kolumna: 1, komunikat: "Niepoprawny dokument JSON." };
    }
  }
}

/** Zapis czytelny: wcięcie dwóch spacji. */
export function formatujJson(wartosc: unknown): string {
  return JSON.stringify(wartosc, null, 2) ?? "";
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
