// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/errors.ts
// Responsibility:   Implements errors.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Komunikaty błędów dla klienta: po polsku, bez treści wyjątków i bez nazw narzędzi.
//
// Surowa treść z fetch albo z serwera („Failed to fetch”, „Błąd serwera (500)”, treść wyjątku)
// nie mówi klientowi, co się stało ani co zrobić. Ten plik jest jedynym miejscem, w którym powstają teksty o braku sieci i awarii
// serwera; trzy klienty HTTP aplikacji (api.ts, _office/http.ts, _creative/http.ts) biorą je stąd.

export const BRAK_POLACZENIA = "Brak połączenia z serwerem. Sprawdź internet – spróbujemy ponownie.";
export const SERWER_NIE_ODPOWIADA = "Serwer chwilowo nie odpowiada. Spróbuj za chwilę.";
export const BLAD_OGOLNY = "Coś poszło nie tak. Spróbuj ponownie za chwilę.";

/** Czy wyjątek pochodzi z braku sieci: `fetch` zgłasza wtedy `TypeError` („Failed to fetch”). */
export function czyBladSieci(blad: unknown): boolean {
  return blad instanceof TypeError;
}

/** Komunikat dla odpowiedzi HTTP z błędem.
 *
 * Kod 500 i każdy 5xx bez treści od serwera (błąd proxy albo jego strona błędu) to „serwer
 * chwilowo nie odpowiada”. Pozostałe kody 5xx z treścią (np. „poczta jest niedostępna”)
 * zachowują komunikat serwera: pisze się go po polsku dla klienta, a serwer nie przekazuje
 * w nim treści wyjątków (szczegóły idą do dziennika).
 */
export function komunikatHttp(status: number, szczegol: string | null): string {
  const tresc = (szczegol ?? "").trim();
  if (status >= 500 && (status === 500 || !tresc)) return SERWER_NIE_ODPOWIADA;
  if (status === 422 && !tresc) return "Dane są nieprawidłowe. Sprawdź je i spróbuj ponownie.";
  return tresc || `Błąd serwera (${status})`;
}

const POLSKIE_ZNAKI = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;

/** Komunikat dla wyjątku złapanego w interfejsie: klient nie widzi surowej treści wyjątku.
 *
 * Wyjątki z naszych klientów HTTP (`ApiError`) niosą już gotowy polski komunikat. Brak sieci
 * (`TypeError` z `fetch`) daje tekst o braku połączenia. Własne wyjątki aplikacji piszemy po
 * polsku (mają polskie znaki); wyjątki przeglądarki i bibliotek („Failed to fetch”, „HTTP 500”,
 * „Unexpected token”) nie mają ich i dostają tekst ogólny.
 */
export function komunikatDlaKlienta(blad: unknown): string {
  if (blad instanceof Error && typeof (blad as { status?: unknown }).status === "number") return blad.message;
  if (czyBladSieci(blad)) return BRAK_POLACZENIA;
  if (blad instanceof Error && POLSKIE_ZNAKI.test(blad.message)) return blad.message;
  return BLAD_OGOLNY;
}

const ZDARZENIE_SIECI = "nexus:siec";
let sieciBrak = false;

/** Zgłasza paskowi „Brak połączenia”, że zapytanie do serwera nie doszło albo znów dochodzi. */
export function zglosSiec(dziala: boolean): void {
  if (typeof window === "undefined" || sieciBrak === !dziala) return;
  sieciBrak = !dziala;
  window.dispatchEvent(new CustomEvent(ZDARZENIE_SIECI, { detail: { dziala } }));
}

/** Nasłuch zmian stanu sieci zgłaszanych przez klientów HTTP; zwraca funkcję odpinającą. */
export function nasluchujSieci(naZmiane: (dziala: boolean) => void): () => void {
  const obsluga = (zdarzenie: Event) => naZmiane((zdarzenie as CustomEvent<{ dziala: boolean }>).detail.dziala);
  window.addEventListener(ZDARZENIE_SIECI, obsluga);
  return () => window.removeEventListener(ZDARZENIE_SIECI, obsluga);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
