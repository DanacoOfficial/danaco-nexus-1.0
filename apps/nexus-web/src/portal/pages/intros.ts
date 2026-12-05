// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pages/intros.ts
// Responsibility:   Implements intros.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wstępy list portalu (blog, centrum wiedzy, dokumentacja): 80–120 słów, reklamowo, do osoby
// prowadzącej sprawy domowe i jednoosobową firmę; tytuły i opisy list dla wyszukiwarki.
// Karta 6.9 planu naprawy – wstęp nad listą daje stronie treść także wtedy, gdy lista jeszcze się wczytuje.

import { seoStrony } from "../../data/pages-seo";

export const WSTEP_BLOGA =
  "Tu opisujemy, jak Nexus zmienia się z wydania na wydanie i jak wykorzystać go na co dzień: przy rachunkach, umowach, zdjęciach, nagraniach i poczcie. " +
  "Każdy wpis pokazuje jedną sytuację, polecenie, które ją rozwiązuje, i wynik, który odbierasz w rozmowie. " +
  "Piszemy prosto i bez obietnic bez pokrycia – razem z opisem tego, czego Nexus nie zrobi. " +
  "Zajrzyj tu, zanim zlecisz agentowi pierwsze zadanie, albo wróć, gdy chcesz wiedzieć, co nowego wchodzi do produktu: plany, prywatność i katalog narzędzi. " +
  "Wybierz wpis i przełóż go na własne papiery.";

export const WSTEP_WIEDZY =
  "Masz stos skanów, nagranie ze spotkania, umowę po angielsku albo pomysł na logo? " +
  "Poradniki z centrum wiedzy prowadzą od polecenia do gotowego pliku. " +
  "Każdy dotyczy jednej sytuacji z życia domowego albo jednoosobowej firmy: co dołączyć, co napisać, co dostaniesz i co sprawdzić przed użyciem. " +
  "Przeczytasz go w kilka minut, a potem zrobisz to samo na własnym pliku, w rozmowie z Nexusem, bez instalowania czegokolwiek. " +
  "Zacznij od zadania, które ciąży Ci najbardziej, i odbierz arkusz, tekst albo przekład zamiast kolejnego wieczoru z papierami.";

export const WSTEP_DOKUMENTACJI =
  "Dokumentacja prowadzi od pierwszego uruchomienia do codziennej pracy z Nexusem. " +
  "Dowiesz się, gdzie co jest, jak zlecić zadanie, żeby dostać właściwy plik, i jak podłączyć pocztę, kalendarz oraz chmurę osobistą. " +
  "Każda strona opisuje jeden ekran albo moduł, krok po kroku, bez zakładania, że znasz programy do dokumentów. " +
  "Wybierz zagadnienie ze spisu treści albo idź po kolei: zacznij od pierwszego uruchomienia, przejdź do zlecania zadań, a potem dołóż pocztę i kalendarz. " +
  "Po kilku stronach Nexus jest ustawiony pod Twoją pracę, a kolejne zadania zlecasz jednym zdaniem.";

// Tytuły i opisy list dla wyszukiwarki są w jednym źródle z serwerem: data/pages-seo.json.
export const TYTUL_SEO_BLOGA = seoStrony("/portal/blog").tytul;
export const OPIS_SEO_BLOGA = seoStrony("/portal/blog").opis;
export const TYTUL_SEO_WIEDZY = seoStrony("/portal/wiedza").tytul;
export const OPIS_SEO_WIEDZY = seoStrony("/portal/wiedza").opis;
export const TYTUL_SEO_DOKUMENTACJI = seoStrony("/portal/dokumentacja").tytul;

/** Liczba słów tekstu (rozdzielanych białymi znakami) – do testu długości wstępów. */
export const liczbaSlow = (tekst: string): number => tekst.split(/\s+/).filter(Boolean).length;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
