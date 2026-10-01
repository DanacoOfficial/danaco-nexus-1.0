// Podział kart „Funkcje” na grupy tematyczne.
//
// Siedemnaście kart w jednej siatce czytało się jak ściana banerów: kilka ekranów tego samego
// kształtu, bez punktu zaczepienia dla oka. Grupa to dwa–cztery banery i obok nich panel
// z nagłówkiem, jednym zdaniem i animowaną kartą pracy. Karty wskazujemy nagłówkiem z `KARTY`
// (tresc.ts), więc tekst karty ma jedno źródło; test `grupyFunkcji.test.ts` pilnuje, że żadna
// karta nie wypadła ze strony i żadna nie stoi w dwóch grupach.

import { KARTY, type Karta } from "./tresc";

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
  /** Postać wyniku na końcu animacji — formaty i wyniki wymienione w kartach grupy. */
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
    tytul: "Papier wchodzi krzywy – wychodzi gotowy",
    komunikat: "Skan faktury i pismo do ubezpieczyciela kończą się plikiem, a nie opisem, jak go zrobić.",
    zlecenie: "Wyprostuj skan i wypisz kwotę z terminem.",
    wynik: "PDF · DOCX",
    karty: ["Krzywe zdjęcie faktury. Czysty PDF", "Pismo do ubezpieczyciela"],
  },
  {
    id: "wiedza",
    sekcja: "praca",
    nad: "Wiedza i spotkania",
    tytul: "Pytasz po swojemu – dostajesz źródło",
    komunikat: "Wyszukiwanie po znaczeniu w dokumentach, badanie z przypisami i jedna strona notatek z godziny nagrania.",
    zlecenie: "Zbadaj temat i oddaj raport z przypisami.",
    wynik: "raport · notatki · lista zadań",
    karty: ["Pytasz własnymi słowami", "Temat zbadany. Każde zdanie ze źródłem", "Godzina nagrania. Jedna strona notatek"],
  },
  {
    id: "poczta",
    sekcja: "praca",
    nad: "Poczta, chmura i komputer",
    tytul: "Skrzynka, pliki i dysk pod ręką",
    komunikat: "Nexus czyta pocztę, wpisuje terminy i sięga do plików. To, co wysyła albo zmienia, czeka na Twoją zgodę.",
    zlecenie: "Odpisz klientowi i wpisz termin do kalendarza.",
    wynik: "szkic odpowiedzi · termin",
    karty: [
      "Skrzynka odpisana. Termin w kalendarzu",
      "Pliki pod tym samym dachem",
      "Sięga do Twojego komputera",
    ],
  },
  {
    id: "plany",
    sekcja: "zycie",
    nad: "Dom i codzienne plany",
    tytul: "Kolacja, weekend i lista zakupów",
    komunikat: "Przepis z tego, co jest w lodówce, lista zakupów i plan weekendu – w PDF albo w arkuszu.",
    zlecenie: "Zaplanuj sobotę w Kazimierzu.",
    wynik: "plan · PDF · arkusz",
    karty: ["Kolacja z tego, co w lodówce", "Sobota w Kazimierzu"],
  },
  {
    id: "glos",
    sekcja: "zycie",
    nad: "Głos i języki",
    tytul: "Słucha, czyta na głos i tłumaczy",
    komunikat: "Nexus słucha po polsku, czyta odpowiedź na głos i przekłada instrukcję z zachowaniem układu.",
    zlecenie: "Przetłumacz instrukcję i przeczytaj ją na głos.",
    wynik: "DOCX · odpowiedź na głos",
    karty: ["Bajka na dobranoc, czytana na głos", "Instrukcja po niemiecku. Czytasz po polsku"],
  },
  {
    id: "zdjecia",
    sekcja: "tworczosc",
    nad: "Zdjęcia i film",
    tytul: "Setki zdjęć – jedno zdanie",
    komunikat: "Korekta, nowe tło, archiwum dla rodziny i film z napisami – mówisz, co zmienić, resztę robi Nexus.",
    zlecenie: "Popraw zdjęcia z wakacji i spakuj je dla rodziny.",
    wynik: "ZIP · GIF · film",
    karty: [
      "312 zdjęć z wakacji. Jedno polecenie",
      "Tło wycięte, obiekt starty z kadru",
      "Filmik ze zdjęć z wakacji",
    ],
  },
  {
    id: "grafika",
    sekcja: "tworczosc",
    nad: "Grafika i strony",
    tytul: "Od opisu do projektu i strony w sieci",
    komunikat: "Logo, ulotka i strona klubu powstają w rozmowie: projekt do druku, strona pod adresem /s/nazwa-strony/.",
    zlecenie: "Zaprojektuj ulotkę dla klubu.",
    wynik: "PNG · SVG · PDF",
    karty: ["Logo, ulotka i plakat do druku", "Strona dla klubu. Adres jeszcze tego dnia"],
  },
];

const WEDLUG_NAGLOWKA = new Map(KARTY.map((karta) => [karta.naglowek, karta]));

/** Karty grupy z `KARTY`; nagłówek bez karty pomija, a zgłasza go test `grupyFunkcji.test.ts`. */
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
