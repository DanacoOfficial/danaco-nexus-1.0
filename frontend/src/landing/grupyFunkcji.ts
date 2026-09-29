// Podział kart „Funkcje” na grupy tematyczne.
//
// Siedemnaście kart w jednej siatce czytało się jak ściana banerów: kilka ekranów tego samego
// kształtu, bez punktu zaczepienia dla oka. Grupa to dwa–cztery banery i obok nich panel
// z nagłówkiem, jednym zdaniem i animowaną kartą pracy. Karty wskazujemy nagłówkiem z `KARTY`
// (tresc.ts), więc tekst karty ma jedno źródło; test `grupyFunkcji.test.ts` pilnuje, że żadna
// karta nie wypadła ze strony i żadna nie stoi w dwóch grupach.

import { KARTY, type Karta } from "./tresc";

export interface GrupaFunkcji {
  id: string;
  /** Nazwa tematu nad nagłówkiem grupy. */
  nad: string;
  tytul: string;
  /** Jedno zdanie pod nagłówkiem — streszczenie kart grupy, bez nowych obietnic. */
  komunikat: string;
  /** Przykładowe polecenie w dymku animacji; składa się z tego, co mówią karty grupy. */
  zlecenie: string;
  /** Postać wyniku na końcu animacji — formaty i wyniki wymienione w kartach grupy. */
  wynik: string;
  /** Nagłówki kart z `KARTY`, w kolejności wyświetlania. */
  karty: string[];
}

export const GRUPY_FUNKCJI: GrupaFunkcji[] = [
  {
    id: "papiery",
    nad: "Dokumenty i pisma",
    tytul: "Papier wchodzi krzywy. Wychodzi gotowy.",
    komunikat: "Skan faktury, pismo do ubezpieczyciela i instrukcja w obcym języku kończą się plikiem, a nie opisem, jak go zrobić.",
    zlecenie: "Wyprostuj skan i wypisz kwotę z terminem.",
    wynik: "PDF · DOCX",
    karty: [
      "Krzywe zdjęcie faktury. Czysty PDF.",
      "Pismo do ubezpieczyciela.",
      "Instrukcja po niemiecku. Czytasz po polsku.",
    ],
  },
  {
    id: "zdjecia",
    nad: "Zdjęcia i film",
    tytul: "Setki zdjęć. Jedno zdanie.",
    komunikat: "Korekta, nowe tło, archiwum dla rodziny i film z napisami — mówisz, co zmienić, resztę robi Nexus.",
    zlecenie: "Popraw zdjęcia z wakacji i spakuj je dla rodziny.",
    wynik: "ZIP · GIF · film",
    karty: [
      "312 zdjęć z wakacji. Jedno polecenie.",
      "Tło wycięte, obiekt starty z kadru.",
      "Filmik ze zdjęć z wakacji.",
    ],
  },
  {
    id: "grafika",
    nad: "Grafika i strony",
    tytul: "Od opisu do projektu i strony w sieci.",
    komunikat: "Logo, ulotka i strona klubu powstają w rozmowie: projekt do druku, strona pod adresem /s/nazwa-strony/.",
    zlecenie: "Zaprojektuj ulotkę dla klubu.",
    wynik: "PNG · SVG · PDF",
    karty: ["Logo, ulotka i plakat do druku.", "Strona dla klubu. Adres jeszcze tego dnia."],
  },
  {
    id: "glos",
    nad: "Głos i nagrania",
    tytul: "Mówisz, zamiast pisać.",
    komunikat: "Nexus słucha po polsku, czyta odpowiedź na głos i z godziny nagrania robi jedną stronę notatek.",
    zlecenie: "Spisz nagranie ze spotkania i wypisz zadania.",
    wynik: "notatki · lista zadań",
    karty: ["Bajka na dobranoc, czytana na głos.", "Godzina nagrania. Jedna strona notatek."],
  },
  {
    id: "wiedza",
    nad: "Wiedza i codzienne plany",
    tytul: "Pytasz po swojemu. Dostajesz źródło.",
    komunikat: "Wyszukiwanie po znaczeniu, badanie z przypisami, przepis z listą zakupów i plan weekendu — w PDF albo w arkuszu.",
    zlecenie: "Zbadaj temat i oddaj raport z przypisami.",
    wynik: "raport · PDF · arkusz",
    karty: [
      "Pytasz własnymi słowami.",
      "Temat zbadany. Każde zdanie ze źródłem.",
      "Kolacja z tego, co w lodówce.",
      "Sobota w Kazimierzu.",
    ],
  },
  {
    id: "poczta",
    nad: "Poczta, chmura i komputer",
    tytul: "Skrzynka, pliki i dysk pod ręką.",
    komunikat: "Nexus czyta pocztę, wpisuje terminy i sięga do plików. To, co wysyła albo zmienia, czeka na Twoją zgodę.",
    zlecenie: "Odpisz klientowi i wpisz termin do kalendarza.",
    wynik: "szkic odpowiedzi · termin",
    karty: [
      "Skrzynka odpisana. Termin w kalendarzu.",
      "Pliki pod tym samym dachem.",
      "Sięga do Twojego komputera.",
    ],
  },
];

const WEDLUG_NAGLOWKA = new Map(KARTY.map((karta) => [karta.naglowek, karta]));

/** Karty grupy z `KARTY`; nagłówek bez karty pomija, a zgłasza go test `grupyFunkcji.test.ts`. */
export function kartyGrupy(grupa: GrupaFunkcji): Karta[] {
  return grupa.karty.flatMap((naglowek) => WEDLUG_NAGLOWKA.get(naglowek) ?? []);
}

/** Karty, których nie ma w żadnej grupie — na stronie trafiają do grupy ostatniej. */
export function kartyBezGrupy(): Karta[] {
  const przydzielone = new Set(GRUPY_FUNKCJI.flatMap((grupa) => grupa.karty));
  return KARTY.filter((karta) => !przydzielone.has(karta.naglowek));
}
