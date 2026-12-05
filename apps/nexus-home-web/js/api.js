// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/api.js
// Responsibility:   Implements api.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
const NAGLOWEK_ZADANIA = { "X-Nexus-Request": "1" };

export const BLAD_SIECI = "Nie udało się połączyć z serwerem. Sprawdź połączenie i spróbuj ponownie.";
export const BLAD_OGOLNY = "Coś poszło nie tak po naszej stronie. Spróbuj ponownie za chwilę.";
export const BLAD_DANYCH = "Sprawdź wpisane dane i spróbuj ponownie.";

// Zaplecze zwraca po polsku komunikaty o błędach użytkownika (4xx jako tekst);
// reszta (błędy walidacji w postaci listy, awarie) dostaje komunikat ogólny.
const komunikatBledu = (status, dane) => {
  // 503 z kodem `poczta_niedostepna`: konto nie powstało, bo Nexus Mail nie odpowiada; treść jest dla użytkownika.
  if (status === 503 && dane && dane.kod === "poczta_niedostepna" && typeof dane.detail === "string") return dane.detail;
  if (status < 500 && dane && typeof dane.detail === "string") return dane.detail;
  if (status === 422) return BLAD_DANYCH;
  return BLAD_OGOLNY;
};

export async function zadanie(metoda, sciezka, cialo) {
  const naglowki = { ...NAGLOWEK_ZADANIA };
  if (cialo !== undefined) naglowki["Content-Type"] = "application/json";
  const opcje = { method: metoda, headers: naglowki, credentials: "same-origin" };
  if (cialo !== undefined) opcje.body = JSON.stringify(cialo);
  let odpowiedz;
  try {
    odpowiedz = await fetch(sciezka, opcje);
  } catch {
    return { ok: false, status: 0, dane: null, komunikat: BLAD_SIECI };
  }
  let dane = null;
  try {
    dane = await odpowiedz.json();
  } catch {
    dane = null;
  }
  return {
    ok: odpowiedz.ok,
    status: odpowiedz.status,
    dane,
    komunikat: odpowiedz.ok ? "" : komunikatBledu(odpowiedz.status, dane),
  };
}

export const parametrNext = () => new URLSearchParams(window.location.search).get("next") || "";

const bezZnakowSterujacych = (tekst) => [...tekst].every((znak) => znak.charCodeAt(0) > 0x1f && znak !== "\x7f");
const sciezkaWitryny = (dalej) =>
  typeof dalej === "string" && /^\/(?![/\\])[^\\]*$/.test(dalej) && bezZnakowSterujacych(dalej);

// Ostatnia zapora przed przekierowaniem poza witrynę: tylko ścieżki tej witryny.
export function przejdz(dalej, domyslny = "/account") {
  window.location.assign(sciezkaWitryny(dalej) ? dalej : domyslny);
}

// Adres powrotu zatwierdzony przez zaplecze (`dalej`): ścieżka witryny albo adres aplikacji z listy
// dozwolonych Home. Tu odpada wszystko, co nie jest adresem http(s), na wypadek błędu zaplecza.
export function adresAplikacji(dalej) {
  if (typeof dalej !== "string" || !bezZnakowSterujacych(dalej) || dalej.includes("\\")) return "";
  try {
    const adres = new URL(dalej);
    return (adres.protocol === "https:" || adres.protocol === "http:") && adres.origin !== window.location.origin
      ? adres.href
      : "";
  } catch {
    return "";
  }
}

export function przejdzZatwierdzony(dalej, domyslny = "/account") {
  const aplikacja = adresAplikacji(dalej);
  if (aplikacja) window.location.assign(aplikacja);
  else przejdz(dalej, domyslny);
}

export const adresZNext = (sciezka, next) =>
  next ? `${sciezka}?next=${encodeURIComponent(next)}` : sciezka;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
