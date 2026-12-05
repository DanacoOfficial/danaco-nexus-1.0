// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/text.ts
// Responsibility:   Implements text.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Napisy interfejsu terminala (po polsku, formy bezosobowe). Jedno miejsce, żeby lista
// do akceptacji (wykonanie/g1/w6/bylo-jest.md) zgadzała się z tym, co widać na ekranie.

export const TEKSTY = {
  szukaj: "Szukaj w terminalu",
  polecenia: "Polecenia",
  samouczek: "Samouczek",
  kopiuj: "Kopiuj",
  wklej: "Wklej",
  przerwij: "Przerwij",
  przerwijOpis: "Przerwij działające polecenie (Ctrl+C)",
  nowaKarta: "Nowa karta",
  zamknijKarte: (nazwa: string) => `Zamknij kartę ${nazwa}`,
  zamknijTerminal: "Zamknij terminal",
  karty: "Karty terminala",
  nazwaKarty: (numer: number) => `Terminal ${numer}`,
  licznik: (uzyte: number, limit: number) => `${uzyte} z ${limit} terminali`,
  limitOsiagniety: (limit: number) => `Osiągnięto limit terminali (${limit}). Zamknij inną kartę, aby otworzyć nową.`,
  brakKart: "Nie ma otwartych kart terminala.",
  otworzTerminal: "Otwórz terminal",
  schowekZablokowany: "Przeglądarka nie zezwala na odczyt schowka. Wklej tekst skrótem Ctrl+Shift+V.",
  brakPolaczenia: "Terminal nie jest połączony. Poczekaj na połączenie albo uruchom kartę ponownie.",
  skopiowano: "Skopiowano zaznaczenie.",
  brakZaznaczenia: "Nie ma zaznaczonego tekstu do skopiowania.",
  stan: {
    wczytywanie: "Wczytywanie terminala…",
    laczenie: "Łączenie…",
    polaczono: "Połączono",
    zakonczono: "Sesja zakończona",
    blad: "Błąd terminala",
    ponawianie: (proba: number, sekundy: number) => `Połączenie zerwane. Ponowna próba ${proba} za ${sekundy} s…`,
  },
} as const;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
