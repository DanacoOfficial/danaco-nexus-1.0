// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/groups-functions.ts
// Responsibility:   Implements groups-functions.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podział kart „Funkcje” na grupy tematyczne.
//
// Siedemnaście kart w jednej siatce czytało się jak ściana banerów: kilka ekranów tego samego
// kształtu, bez punktu zaczepienia dla oka. Grupa to dwa–cztery banery i obok nich panel
// z nagłówkiem, jednym zdaniem i animowaną kartą pracy. Karty wskazujemy nagłówkiem z `KARTY`
// (tresc.ts), więc tekst karty ma jedno źródło; test `groups-functions.test.ts` pilnuje, że żadna
// karta nie wypadła ze strony i żadna nie stoi w dwóch grupach.

import { KARTY, type Karta } from "./content";

/** Sekcja strony, w której stoi grupa: praca, życie albo twórczość (`WSTEPY_SEKCJI` w tresc.ts). */
export type SekcjaFunkcji = "praca" | "zycie" | "tworczosc";

export interface GrupaFunkcji {
  id: string;
  sekcja: SekcjaFunkcji;
  /** Nazwa tematu nad nagłówkiem grupy. */
  nad: string;
  tytul: string;
  /** Jedno zdanie pod nagłówkiem — streszczenie kart grupy, bez nowych obietnic. */
  komunikat: string;
  /** Przykładowe polecenie w dymku animacji; składa się z tego, co mówią karty grupy. */
  zlecenie: string;
  /** Kroki pracy w animacji, słowami klienta (najwyżej cztery); każdy wynika z narzędzi kart grupy. */
  kroki: string[];
  /** Wynik na końcu animacji — to, co odbierasz, nazwane po ludzku. */
  wynik: string;
  /** Nagłówki kart z `KARTY`, w kolejności wyświetlania. */
  karty: string[];
}

/**
 * Grupy w kolejności strony. Sekcje „Stworzony do pracy” i „Stworzony również do życia” mają
 * wyłącznie karty swojego rodzaju (napis „Praca” albo „Życie” na karcie nie może przeczyć
 * nagłówkowi), a „Twórczość bez granic” – zdjęcia, film i grafikę obu rodzajów.
 */
export const GRUPY_FUNKCJI: GrupaFunkcji[] = [
  {
    id: "papiery",
    sekcja: "praca",
    nad: "Dokumenty i pisma",
    tytul: "Koniec z papierkową robotą",
    komunikat: "Zamiast przepisywać i formatować, otrzymujesz dokument, który od razu wydrukujesz, wyślesz albo zachowasz na później.",
    zlecenie: "Odczytaj tę fakturę i wypisz kwotę oraz termin płatności.",
    kroki: ["Prostuję i oczyszczam skan", "Odczytuję tekst faktury", "Wypisuję kwotę i termin"],
    wynik: "Faktura w PDF z kwotą i terminem",
    karty: ["Faktury bez przepisywania", "Pismo, które załatwia sprawę"],
  },
  {
    id: "wiedza",
    sekcja: "praca",
    nad: "Wiedza i spotkania",
    tytul: "Wiedza zawsze pod ręką",
    komunikat: "Nexus odnajduje informacje w Twoich dokumentach, bada nowe tematy ze wskazaniem źródeł i zamienia długie spotkania w zwięzłe notatki.",
    zlecenie: "Zbadaj ten temat i przygotuj raport ze źródłami.",
    kroki: ["Przeglądam strony i publikacje", "Zapisuję najważniejsze źródła", "Piszę raport z przypisami"],
    wynik: "Raport z przypisami",
    karty: ["Odpowiedzi prosto z Twoich dokumentów", "Raport, który sprawdzisz u źródła", "Spotkanie streszczone na jednej stronie"],
  },
  {
    id: "poczta",
    sekcja: "praca",
    nad: "Poczta, chmura i komputer",
    tytul: "Codzienna administracja w dobrych rękach",
    komunikat: "Nexus pomaga odpowiadać na wiadomości, pilnuje terminów i odnajduje pliki. Ostatnie słowo zawsze należy do Ciebie: wiadomość wysyłasz własnym kliknięciem.",
    zlecenie: "Odpowiedz klientowi i dopisz spotkanie do kalendarza.",
    kroki: ["Odszukuję wiadomość od klienta", "Przygotowuję odpowiedź", "Dopisuję spotkanie do kalendarza"],
    wynik: "Odpowiedź czeka na Twoje „Wyślij”",
    karty: [
      "Skrzynka pod kontrolą",
      "Twoje pliki zawsze przy Tobie",
      "Twój komputer w zasięgu rozmowy",
    ],
  },
  {
    id: "plany",
    sekcja: "zycie",
    nad: "Dom i codzienne plany",
    tytul: "Codzienne sprawy z głowy",
    komunikat: "Nexus podpowie, co ugotować, przygotuje listę zakupów i zaplanuje weekend. Plan dostajesz w wygodnym pliku, gotowym do wydruku albo do telefonu.",
    zlecenie: "Zaplanuj rodzinną sobotę w Kazimierzu.",
    kroki: ["Sprawdzam atrakcje i godziny otwarcia", "Układam plan dnia", "Zapisuję plan w PDF"],
    wynik: "Plan dnia w PDF",
    karty: ["Kolacja z tego, co masz w lodówce", "Weekend zaplanowany od rana do wieczora"],
  },
  {
    id: "glos",
    sekcja: "zycie",
    nad: "Głos i języki",
    tytul: "Wystarczy powiedzieć",
    komunikat: "Rozmawiasz z Nexusem głosem, po polsku, a odpowiedź słyszysz na głos. Dokument w obcym języku przetłumaczy z zachowaniem oryginalnego układu.",
    zlecenie: "Przetłumacz tę instrukcję na polski i przeczytaj mi ją.",
    kroki: ["Tłumaczę z zachowaniem układu", "Czytam tekst na głos"],
    wynik: "Instrukcja po polsku",
    karty: ["Bajka na dobranoc czytana na głos", "Obcy język przestaje być przeszkodą"],
  },
  {
    id: "zdjecia",
    sekcja: "tworczosc",
    nad: "Zdjęcia i film",
    tytul: "Wspomnienia w pięknej oprawie",
    komunikat: "Powiedz, co chcesz zmienić, a Nexus poprawi zdjęcia, wymieni tło i złoży z nich film z napisami dla całej rodziny.",
    zlecenie: "Popraw zdjęcia z wakacji i przygotuj je dla rodziny.",
    kroki: ["Poprawiam kolory i światło", "Zmniejszam zdjęcia do wysyłki", "Pakuję album dla rodziny", "Zapisuję album w Twojej chmurze"],
    wynik: "Album z wakacji w archiwum ZIP",
    karty: [
      "Cały album z wakacji jednym poleceniem",
      "Zdjęcie dokładnie takie, jak chcesz",
      "Film z wakacji gotowy do pokazania",
    ],
  },
  {
    id: "grafika",
    sekcja: "tworczosc",
    nad: "Grafika i strony",
    tytul: "Twój pomysł nabiera kształtu",
    komunikat: "Opisz, czego potrzebujesz, a Nexus zaprojektuje logo, ulotkę albo całą stronę internetową. Projekt dostaniesz w pliku dla drukarni, a stronę opublikujesz, kiedy uznasz, że jest gotowa.",
    zlecenie: "Zaprojektuj ulotkę na festyn naszego klubu.",
    kroki: ["Projektuję grafikę", "Dopasowuję tekst i kolory", "Przygotowuję plik do drukarni"],
    wynik: "Ulotka w PDF dla drukarni",
    karty: ["Grafika gotowa do druku", "Strona internetowa jeszcze dziś"],
  },
];

const WEDLUG_NAGLOWKA = new Map(KARTY.map((karta) => [karta.naglowek, karta]));

/** Karty grupy z `KARTY`; nagłówek bez karty pomija, a zgłasza go test `groups-functions.test.ts`. */
export function kartyGrupy(grupa: GrupaFunkcji): Karta[] {
  return grupa.karty.flatMap((naglowek) => WEDLUG_NAGLOWKA.get(naglowek) ?? []);
}

/** Grupy jednej sekcji strony, z numerem grupy liczonym w całej kolejności (`GRUPY_FUNKCJI`). */
export function grupySekcji(sekcja: SekcjaFunkcji): { grupa: GrupaFunkcji; numer: number }[] {
  return GRUPY_FUNKCJI.flatMap((grupa, numer) => (grupa.sekcja === sekcja ? [{ grupa, numer }] : []));
}

/** Karty, których nie ma w żadnej grupie — na stronie trafiają do grupy ostatniej. */
export function kartyBezGrupy(): Karta[] {
  const przydzielone = new Set(GRUPY_FUNKCJI.flatMap((grupa) => grupa.karty));
  return KARTY.filter((karta) => !przydzielone.has(karta.naglowek));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
