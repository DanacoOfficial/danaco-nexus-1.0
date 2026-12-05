// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/commands.ts
// Responsibility:   Implements commands.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przykłady poleceń sekcji „Wszystko, czego potrzebujesz. W jednym miejscu” — sześć tematów po trzy polecenia.
//
// Każde polecenie ma kroki i wynik. Krok ma dwa pola: `tekst` widzi klient (słowami klienta,
// bez nazw narzędzi), a `narzedzie` to nazwa z katalogu narzędzi, na której krok stoi – test
// `commands.test.ts` pilnuje, że pokaz nie obiecuje niczego spoza katalogu. Wynik jest
// przykładem: nazwa pliku pokazuje rodzaj rezultatu, nie obiecuje konkretnej nazwy.

export type IkonaTematu = "zdjecie" | "skan" | "pismo" | "grafika" | "dom" | "plan";

export interface KrokPolecenia {
  /** To, co widzi klient w pokazie rozmowy. */
  tekst: string;
  /** Nazwa narzędzia z katalogu (`data/tools.ts`), na której krok stoi; na stronie się nie wyświetla. */
  narzedzie: string;
}

export interface Polecenie {
  tresc: string;
  kroki: KrokPolecenia[];
  wynik: { plik: string; opis: string };
}

export interface TematPolecen {
  id: string;
  nazwa: string;
  ikona: IkonaTematu;
  /** Barwa tematu — token marki albo ich mieszanka (bez wartości własnych). */
  barwa: string;
  polecenia: [Polecenie, Polecenie, Polecenie];
}

export const TEMATY_POLECEN: TematPolecen[] = [
  {
    id: "zdjecia",
    nazwa: "Zdjęcia",
    ikona: "zdjecie",
    barwa: "var(--color-brand-apricot)",
    polecenia: [
      {
        tresc: "Odśwież stare zdjęcie babci",
        kroki: [
          { tekst: "Przywracam kolory i ostrość", narzedzie: "Popraw zdjęcie" },
          { tekst: "Odtwarzam szczegóły twarzy", narzedzie: "Odtwórz twarze na zdjęciu" },
          { tekst: "Powiększam zdjęcie", narzedzie: "Powiększ obraz" },
        ],
        wynik: { plik: "babcia-1974-odnowione.jpg", opis: "Zdjęcie z odzyskanymi kolorami i ostrością" },
      },
      {
        tresc: "Przygotuj zdjęcie z gór do wydruku 50 × 70 cm",
        kroki: [
          { tekst: "Powiększam zdjęcie bez utraty ostrości", narzedzie: "Powiększ obraz" },
          { tekst: "Przygotowuję plik dla drukarni", narzedzie: "Plik dla drukarni" },
        ],
        wynik: { plik: "gory-50x70.pdf", opis: "Plik w jakości do dużego wydruku" },
      },
      {
        tresc: "Zmniejsz zdjęcia z wakacji do wysłania rodzinie",
        kroki: [
          { tekst: "Zmniejszam zdjęcia do wysyłki", narzedzie: "Zmień format i rozmiar zdjęć" },
          { tekst: "Pakuję je w jedno archiwum", narzedzie: "Spakuj pliki" },
        ],
        wynik: { plik: "wakacje.zip", opis: "Wszystkie zdjęcia gotowe do wysłania" },
      },
    ],
  },
  {
    id: "skany",
    nazwa: "Skany i dokumenty",
    ikona: "skan",
    barwa: "var(--color-brand-sky)",
    polecenia: [
      {
        tresc: "Przepisz faktury ze skanów do arkusza",
        kroki: [
          { tekst: "Odczytuję tekst ze skanów", narzedzie: "Rozpoznaj tekst ze skanu" },
          { tekst: "Zbieram kwoty w jednej tabeli", narzedzie: "Wyciągnij tekst" },
        ],
        wynik: { plik: "faktury.xlsx", opis: "Arkusz z kwotami ze wszystkich faktur" },
      },
      {
        tresc: "Streść mi umowę najmu",
        kroki: [
          { tekst: "Odczytuję umowę", narzedzie: "Rozpoznaj tekst ze skanu" },
          { tekst: "Wybieram najważniejsze zapisy", narzedzie: "Napisz dokument" },
        ],
        wynik: { plik: "umowa-najmu-streszczenie.pdf", opis: "Najważniejsze zapisy na jednej stronie" },
      },
      {
        tresc: "Wypisz terminy z pisma z urzędu i dodaj je do kalendarza",
        kroki: [
          { tekst: "Odczytuję pismo", narzedzie: "Rozpoznaj tekst ze skanu" },
          { tekst: "Wpisuję terminy do kalendarza", narzedzie: "Wpisz wydarzenie" },
        ],
        wynik: { plik: "Terminy w kalendarzu", opis: "Każdy termin z przypomnieniem" },
      },
    ],
  },
  {
    id: "pisma",
    nazwa: "Pisma i tłumaczenia",
    ikona: "pismo",
    barwa: "var(--color-brand-iris)",
    polecenia: [
      {
        tresc: "Napisz pismo do wspólnoty mieszkaniowej",
        kroki: [{ tekst: "Piszę pismo w odpowiedniej formie", narzedzie: "Napisz dokument" }],
        wynik: { plik: "pismo-do-wspolnoty.docx", opis: "Pismo gotowe do podpisu" },
      },
      {
        tresc: "Przetłumacz instrukcję z niemieckiego na polski",
        kroki: [
          { tekst: "Odczytuję instrukcję", narzedzie: "Rozpoznaj tekst ze skanu" },
          { tekst: "Tłumaczę z zachowaniem układu", narzedzie: "Przetłumacz dokument" },
        ],
        wynik: { plik: "instrukcja-pl.pdf", opis: "Instrukcja po polsku z zachowanym układem" },
      },
      {
        tresc: "Przygotuj odpowiedź na wiadomość od księgowej",
        kroki: [
          { tekst: "Odszukuję wiadomość", narzedzie: "Znajdź wiadomość" },
          { tekst: "Czytam, o co prosi księgowa", narzedzie: "Przeczytaj wiadomość" },
          { tekst: "Piszę odpowiedź", narzedzie: "Przygotuj szkic" },
        ],
        wynik: { plik: "Szkic odpowiedzi", opis: "Wyjdzie, gdy klikniesz „Wyślij”" },
      },
    ],
  },
  {
    id: "grafika",
    nazwa: "Grafika i druk",
    ikona: "grafika",
    barwa: "var(--color-brand-rose)",
    polecenia: [
      {
        tresc: "Zaprojektuj logo i wizytówkę dla mojej firmy",
        kroki: [
          { tekst: "Projektuję logo i wizytówkę", narzedzie: "Zaprojektuj grafikę" },
          { tekst: "Przygotowuję pliki dla drukarni", narzedzie: "Plik dla drukarni" },
        ],
        wynik: { plik: "logo-i-wizytowka.zip", opis: "Komplet plików do sieci, edycji i druku" },
      },
      {
        tresc: "Przygotuj kartkę na 80. urodziny babci",
        kroki: [
          { tekst: "Odświeżam zdjęcie", narzedzie: "Popraw zdjęcie" },
          { tekst: "Projektuję kartkę z życzeniami", narzedzie: "Zaprojektuj grafikę" },
          { tekst: "Przygotowuję plik do druku", narzedzie: "Plik dla drukarni" },
        ],
        wynik: { plik: "kartka-80-urodziny.pdf", opis: "Kartka A5 gotowa do wydruku" },
      },
      {
        tresc: "Usuń tło z tego zdjęcia",
        kroki: [{ tekst: "Wycinam postać z tła", narzedzie: "Wytnij z tła" }],
        wynik: { plik: "zdjecie-bez-tla.png", opis: "Zdjęcie z przezroczystym tłem" },
      },
    ],
  },
  {
    id: "dom",
    nazwa: "Dom i rodzina",
    ikona: "dom",
    barwa: "color-mix(in srgb, var(--color-brand-apricot) 50%, var(--color-brand-rose))",
    polecenia: [
      {
        tresc: "Przeczytaj Zosi bajkę o smoku",
        kroki: [
          { tekst: "Piszę bajkę", narzedzie: "Napisz dokument" },
          { tekst: "Czytam ją na głos", narzedzie: "Nagraj lektora" },
        ],
        wynik: { plik: "Bajka o smoku", opis: "Przeczytana na głos, po polsku" },
      },
      {
        tresc: "Co ugotować z tego, co mam w lodówce?",
        kroki: [{ tekst: "Układam przepis i listę zakupów", narzedzie: "Napisz dokument" }],
        wynik: { plik: "obiad.pdf", opis: "Przepis z listą brakujących zakupów" },
      },
      {
        tresc: "Znajdź gwarancję na pralkę",
        kroki: [{ tekst: "Przeszukuję Twoje dokumenty", narzedzie: "Szukaj w swoich dokumentach" }],
        wynik: { plik: "gwarancja-pralka.pdf", opis: "Odnaleziona wśród Twoich plików" },
      },
    ],
  },
  {
    id: "plany",
    nazwa: "Plany i spotkania",
    ikona: "plan",
    barwa: "color-mix(in srgb, var(--color-brand-sky) 50%, var(--color-brand-iris))",
    polecenia: [
      {
        tresc: "Zaplanuj nam sobotę w Kazimierzu",
        kroki: [
          { tekst: "Sprawdzam atrakcje i godziny otwarcia", narzedzie: "Szukaj w sieci" },
          { tekst: "Układam plan dnia", narzedzie: "Napisz dokument" },
        ],
        wynik: { plik: "sobota-kazimierz.pdf", opis: "Plan dnia z godzinami i adresami" },
      },
      {
        tresc: "Przygotuj notatkę z zebrania",
        kroki: [
          { tekst: "Spisuję nagranie", narzedzie: "Spisz nagranie" },
          { tekst: "Streszczam ustalenia i zadania", narzedzie: "Napisz dokument" },
        ],
        wynik: { plik: "notatka-z-zebrania.docx", opis: "Streszczenie i lista zadań" },
      },
      {
        tresc: "Wpisz wizytę u dentysty do kalendarza",
        kroki: [{ tekst: "Dopisuję wizytę do kalendarza", narzedzie: "Wpisz wydarzenie" }],
        wynik: { plik: "Wizyta w kalendarzu", opis: "Z przypomnieniem dzień wcześniej" },
      },
    ],
  },
];

/** Wszystkie polecenia po kolei — kolejność przełączania pokazu. */
export const WSZYSTKIE_POLECENIA = TEMATY_POLECEN.flatMap((temat, t) =>
  temat.polecenia.map((polecenie, p) => ({ temat: t, polecenie: p, tresc: polecenie.tresc })),
);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
