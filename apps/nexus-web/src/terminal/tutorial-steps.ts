// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/tutorial-steps.ts
// Responsibility:   Implements tutorial-steps.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pamięć „samouczek obejrzany” – wyłącznie wygoda tej przeglądarki, więc każdy odczyt
// i zapis jest w try/catch (tryb prywatny, zablokowane dane witryny).

const KLUCZ = "nexus-terminal-samouczek";

export function samouczekObejrzany(): boolean {
  try {
    return localStorage.getItem(KLUCZ) === "1";
  } catch {
    return false;
  }
}

export function zapamietajSamouczek(): void {
  try {
    localStorage.setItem(KLUCZ, "1");
  } catch {
    /* bez pamięci samouczek pokaże się przy następnym otwarciu */
  }
}

export interface KrokSamouczka {
  tytul: string;
  tresc: string[];
  /** Polecenia pokazane jako kod. */
  polecenia?: string[];
}

export const KROKI_SAMOUCZKA: readonly KrokSamouczka[] = [
  {
    tytul: "Czym jest terminal",
    tresc: [
      "Terminal to okno, w którym pracę zleca się poleceniami: wpisuje się polecenie, naciska Enter i od razu widać wynik.",
      "W Nexusie terminal działa w odizolowanej piaskownicy na serwerze, nie na lokalnym komputerze. Wynik pojawia się na bieżąco, także przy długich poleceniach.",
    ],
  },
  {
    tytul: "Katalog projektu i piaskownica",
    tresc: [
      "Terminal otwiera się w katalogu wybranego projektu. Tam można tworzyć, zmieniać i usuwać pliki, a zmiany są od razu widoczne w projekcie.",
      "Poza katalogiem projektu widać tylko podstawowe programy, i to bez prawa zapisu. Sekrety serwera są niedostępne. Polecenie pwd pokazuje bieżący katalog, a ls jego zawartość.",
    ],
    polecenia: ["pwd", "ls -la"],
  },
  {
    tytul: "Pierwsze polecenia",
    tresc: [
      "Przycisk „Polecenia” obok kart otwiera wykaz 50 podstawowych poleceń. Każda pozycja ma opis widoczny po wskazaniu lub przejściu klawiaturą.",
      "Wybrane polecenie trafia do wiersza poleceń, ale nie uruchamia się: można je poprawić i dopiero Enter je wykonuje. Dobry początek:",
    ],
    polecenia: ["ls", "cd nazwa-katalogu", "mkdir nowy-katalog", "cat plik.txt", "git status"],
  },
  {
    tytul: "Przerywanie poleceń",
    tresc: [
      "Ctrl+C przerywa działające polecenie, na przykład zbyt długi test albo instalację. Ctrl+D kończy wpis lub tryb interaktywny (python3, node), a Ctrl+L czyści ekran.",
      "Strzałka w górę przywołuje poprzednie polecenia, a Tab uzupełnia nazwy plików i katalogów. Shift+Tab przenosi fokus z terminala z powrotem do paska nad nim.",
    ],
  },
  {
    tytul: "Kopiowanie i wklejanie",
    tresc: [
      "Zaznaczony tekst kopiuje się skrótem Ctrl+Shift+C (na Macu Cmd+C) albo przyciskiem „Kopiuj”. Wkleja się skrótem Ctrl+Shift+V (na Macu Cmd+V) albo przyciskiem „Wklej”.",
      "Ctrl+F otwiera wyszukiwanie w wyniku poleceń. Adresy internetowe w wyniku są odnośnikami.",
    ],
  },
  {
    tytul: "Karty",
    tresc: [
      "Każda karta to osobna powłoka, a plus dodaje kolejną. Zamknięcie karty przerywa wszystkie uruchomione w niej procesy.",
      "Liczba kart jest ograniczona limitem planu konta. Licznik przy kartach pokazuje, ile z nich jest w użyciu.",
    ],
  },
  {
    tytul: "Bezczynność i limity",
    tresc: [
      "Sesja kończy się po 15 minutach bez pracy w terminalu, żeby nie zajmować zasobów serwera. Wtedy wystarczy otworzyć nową kartę.",
      "Po krótkim zerwaniu połączenia sesja zostaje przywrócona, jeśli połączenie wróci w ciągu minuty. Pamięć, czas procesora i liczba procesów w terminalu są ograniczone.",
    ],
  },
];

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
