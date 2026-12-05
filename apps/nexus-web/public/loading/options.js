// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/public/loading/options.js
// Responsibility:   Implements options.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/* Ustawienia ekranu ładowania marki. Wczytywane przed `loading.js`.
 *
 * Osobny plik, a nie skrypt wpisany w stronę: nagłówek Content-Security-Policy aplikacji
 * ma `script-src 'self'` bez `'unsafe-inline'`, więc kod w treści dokumentu przeglądarka
 * po prostu odrzuca. Na serwerze deweloperskim nagłówka nie ma i wersja wpisana w stronę
 * działała — na produkcji nie wykonała się ani razu, a wraz z nią otwarcie wracało do
 * domyślnego progu i znikało na gotowej stronie.
 */
window.DanacoLadowanieOpcje = {
  // Otwarcie gra zawsze przy pierwszym wejściu w sesji, także wtedy, gdy strona jest
  // gotowa od razu (pamięć podręczna, szybkie łącze). Domyślny próg 150 ms kasował
  // planszę na gotowej stronie — wtedy otwarcie strony nie miało żadnej animacji,
  // a to jedyne miejsce, w którym znak marki rysuje się na oczach odwiedzającego.
  prog: 0,
  // Twardy koniec czekania na gotowość. Domyślne dziesięć sekund to wieczność na ekranie:
  // przy kiepskim łączu plansza trzymałaby stronę pod zasłoną dłużej, niż ktokolwiek
  // zechce patrzeć na znak. Po tym czasie plansza schodzi tak czy inaczej.
  maks: 4000,
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
