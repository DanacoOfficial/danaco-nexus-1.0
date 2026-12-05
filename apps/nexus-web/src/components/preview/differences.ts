// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/differences.ts
// Responsibility:   Implements differences.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Różnice wierszowe (algorytm Myersa) i sklejanie wersji ze znacznikami konfliktu.

export type RodzajWiersza = "rowne" | "usuniete" | "dopisane";

export interface WierszRoznic {
  rodzaj: RodzajWiersza;
  tekst: string;
  /** Numer wiersza (od 1) w wersji „starej” (serwerowej); brak dla dopisanych. */
  stary?: number;
  /** Numer wiersza (od 1) w wersji „nowej” (mojej); brak dla usuniętych. */
  nowy?: number;
}

/** Ujednolica zakończenia wierszy do \n. */
export function znormalizujKoniecWiersza(tekst: string): string {
  return tekst.replace(/\r\n?/g, "\n");
}

export function podzielNaWiersze(tekst: string): string[] {
  const wiersze = znormalizujKoniecWiersza(tekst).split("\n");
  if (wiersze.length > 0 && wiersze[wiersze.length - 1] === "") wiersze.pop();
  return wiersze;
}

const LIMIT_ROZNICY = 3000;
/** Powyżej tylu różniących się wierszy (po odcięciu wspólnego początku i końca) widok jest prosty: całość usunięta i dopisana. */
const LIMIT_WIERSZY = 5000;

function myers(a: string[], b: string[]): { rodzaj: RodzajWiersza; tekst: string }[] | null {
  const n = a.length;
  const m = b.length;
  const maks = Math.min(n + m, LIMIT_ROZNICY);
  const przesuniecie = maks + 1;
  let v = new Int32Array(2 * maks + 3);
  const slad: Int32Array[] = [];
  let koniec = -1;
  for (let d = 0; d <= maks; d++) {
    slad.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x: number;
      if (k === -d || (k !== d && v[przesuniecie + k - 1] < v[przesuniecie + k + 1])) x = v[przesuniecie + k + 1];
      else x = v[przesuniecie + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      v[przesuniecie + k] = x;
      if (x >= n && y >= m) {
        koniec = d;
        break;
      }
    }
    if (koniec >= 0) break;
    v = v.slice();
  }
  if (koniec < 0) return null;

  const wynik: { rodzaj: RodzajWiersza; tekst: string }[] = [];
  let x = n;
  let y = m;
  for (let d = koniec; d > 0; d--) {
    const vd = slad[d];
    const k = x - y;
    const poprzedniK = k === -d || (k !== d && vd[przesuniecie + k - 1] < vd[przesuniecie + k + 1]) ? k + 1 : k - 1;
    const poprzedniX = vd[przesuniecie + poprzedniK];
    const poprzedniY = poprzedniX - poprzedniK;
    while (x > poprzedniX && y > poprzedniY) {
      x--;
      y--;
      wynik.push({ rodzaj: "rowne", tekst: a[x] });
    }
    if (x === poprzedniX) {
      y--;
      wynik.push({ rodzaj: "dopisane", tekst: b[y] });
    } else {
      x--;
      wynik.push({ rodzaj: "usuniete", tekst: a[x] });
    }
  }
  while (x > 0 && y > 0) {
    x--;
    y--;
    wynik.push({ rodzaj: "rowne", tekst: a[x] });
  }
  return wynik.reverse();
}

/** Różnice od wersji `stara` (serwer) do `nowa` (moja): usunięte i dopisane wiersze z numeracją. */
export function porownaj(stara: string, nowa: string): WierszRoznic[] {
  const a = podzielNaWiersze(stara);
  const b = podzielNaWiersze(nowa);
  let poczatek = 0;
  while (poczatek < a.length && poczatek < b.length && a[poczatek] === b[poczatek]) poczatek++;
  let koniecA = a.length;
  let koniecB = b.length;
  while (koniecA > poczatek && koniecB > poczatek && a[koniecA - 1] === b[koniecB - 1]) {
    koniecA--;
    koniecB--;
  }
  const srodekA = a.slice(poczatek, koniecA);
  const srodekB = b.slice(poczatek, koniecB);
  const operacje: { rodzaj: RodzajWiersza; tekst: string }[] = [];
  for (let i = 0; i < poczatek; i++) operacje.push({ rodzaj: "rowne", tekst: a[i] });
  const srodek =
    (srodekA.length === 0 || srodekB.length === 0 || srodekA.length + srodekB.length > LIMIT_WIERSZY
      ? null
      : myers(srodekA, srodekB)) ??
    // Brak wspólnych wierszy albo różnica ponad limit: całość usunięta i dopisana.
    [
      ...srodekA.map((tekst) => ({ rodzaj: "usuniete" as const, tekst })),
      ...srodekB.map((tekst) => ({ rodzaj: "dopisane" as const, tekst })),
    ];
  operacje.push(...srodek);
  for (let i = koniecA; i < a.length; i++) operacje.push({ rodzaj: "rowne", tekst: a[i] });

  let stary = 0;
  let nowy = 0;
  return operacje.map((operacja) => {
    if (operacja.rodzaj === "rowne") return { ...operacja, stary: ++stary, nowy: ++nowy };
    if (operacja.rodzaj === "usuniete") return { ...operacja, stary: ++stary };
    return { ...operacja, nowy: ++nowy };
  });
}

export const ZNACZNIK_POCZATEK = "<<<<<<< Twoja wersja";
export const ZNACZNIK_SRODEK = "=======";
export const ZNACZNIK_KONIEC = ">>>>>>> Wersja na serwerze";

/** Tekst do ręcznego scalenia: różniące się fragmenty ujęte w znaczniki konfliktu. */
export function scalZeZnacznikami(serwer: string, moja: string): string {
  const wiersze = porownaj(serwer, moja);
  const wynik: string[] = [];
  for (let i = 0; i < wiersze.length; ) {
    if (wiersze[i].rodzaj === "rowne") {
      wynik.push(wiersze[i++].tekst);
      continue;
    }
    const usuniete: string[] = [];
    const dopisane: string[] = [];
    while (i < wiersze.length && wiersze[i].rodzaj !== "rowne") {
      (wiersze[i].rodzaj === "usuniete" ? usuniete : dopisane).push(wiersze[i].tekst);
      i++;
    }
    wynik.push(ZNACZNIK_POCZATEK, ...dopisane, ZNACZNIK_SRODEK, ...usuniete, ZNACZNIK_KONIEC);
  }
  return wynik.join("\n") + (wynik.length ? "\n" : "");
}

export function maZnacznikiKonfliktu(tekst: string): boolean {
  return tekst.split("\n").some((wiersz) => wiersz === ZNACZNIK_POCZATEK || wiersz === ZNACZNIK_KONIEC);
}

const ZNAK: Record<RodzajWiersza, string> = { rowne: " ", usuniete: "-", dopisane: "+" };

/** Wybrane wiersze jako fragment różnic w formacie unified (do rozmowy i schowka). */
export function tekstRoznic(wiersze: WierszRoznic[]): string {
  return wiersze.map((w) => `${ZNAK[w.rodzaj]} ${w.tekst}`).join("\n");
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
