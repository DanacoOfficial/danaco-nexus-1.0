// Przykłady poleceń sekcji „Powiedz to własnymi słowami” — sześć tematów po trzy polecenia.
//
// Każde polecenie ma kroki (polskie nazwy narzędzi z katalogu, tak jak w sekcji Funkcje)
// i wynik: plik albo wpis, który zostaje po pracy. Wynik jest przykładem — nazwa pliku
// pokazuje rodzaj rezultatu, nie obiecuje konkretnej nazwy.

export type IkonaTematu = "zdjecie" | "skan" | "pismo" | "grafika" | "dom" | "plan";

export interface Polecenie {
  tresc: string;
  kroki: string[];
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
        tresc: "Odśwież zdjęcie babci",
        kroki: ["Popraw zdjęcie", "Odtwórz twarze na zdjęciu", "Powiększ obraz"],
        wynik: { plik: "babcia-1974-odnowione.jpg", opis: "JPG · kolory i ostrość przywrócone" },
      },
      {
        tresc: "Powiększ zdjęcie z gór do 50 × 70 cm",
        kroki: ["Powiększ obraz", "Plik dla drukarni"],
        wynik: { plik: "gory-50x70.pdf", opis: "PDF do druku · 300 dpi" },
      },
      {
        tresc: "Zmniejsz 312 zdjęć z wakacji",
        kroki: ["Zmień format i rozmiar zdjęć", "Spakuj pliki"],
        wynik: { plik: "wakacje.zip", opis: "312 zdjęć gotowych do wysyłki" },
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
        tresc: "Przepisz 300 faktur ze skanów",
        kroki: ["Rozpoznaj tekst ze skanu", "Wyciągnij tekst"],
        wynik: { plik: "faktury.xlsx", opis: "Arkusz · 300 wierszy z kwotami" },
      },
      {
        tresc: "Streść umowę najmu",
        kroki: ["Rozpoznaj tekst ze skanu", "Napisz dokument"],
        wynik: { plik: "umowa-najmu-streszczenie.pdf", opis: "PDF · najważniejsze zapisy na stronie" },
      },
      {
        tresc: "Wypisz terminy z pisma z urzędu",
        kroki: ["Rozpoznaj tekst ze skanu", "Wpisz wydarzenie"],
        wynik: { plik: "Terminy w kalendarzu", opis: "Wpisy z przypomnieniem" },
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
        tresc: "Napisz pismo do wspólnoty",
        kroki: ["Napisz dokument"],
        wynik: { plik: "pismo-do-wspolnoty.docx", opis: "DOCX · miejsce na podpis" },
      },
      {
        tresc: "Przetłumacz instrukcję z niemieckiego",
        kroki: ["Rozpoznaj tekst ze skanu", "Przetłumacz dokument"],
        wynik: { plik: "instrukcja-pl.pdf", opis: "PDF · układ i tabele zachowane" },
      },
      {
        tresc: "Odpowiedz na wiadomość od księgowej",
        kroki: ["Znajdź wiadomość", "Przeczytaj wiadomość", "Przygotuj szkic"],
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
        tresc: "Zaprojektuj logo i wizytówkę",
        kroki: ["Zaprojektuj grafikę", "Plik dla drukarni"],
        wynik: { plik: "logo-i-wizytowka.zip", opis: "SVG · PNG · PDF do druku" },
      },
      {
        tresc: "Zrób kartkę na 80. urodziny",
        kroki: ["Popraw zdjęcie", "Zaprojektuj grafikę", "Plik dla drukarni"],
        wynik: { plik: "kartka-80-urodziny.pdf", opis: "PDF · A5 gotowa do druku" },
      },
      {
        tresc: "Wytnij tło z tego zdjęcia",
        kroki: ["Wytnij z tła"],
        wynik: { plik: "zdjecie-bez-tla.png", opis: "PNG · przezroczyste tło" },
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
        kroki: ["Napisz dokument", "Nagraj lektora"],
        wynik: { plik: "Bajka o smoku", opis: "Czytana na głos po polsku" },
      },
      {
        tresc: "Ułóż obiad z tego, co w lodówce",
        kroki: ["Napisz dokument"],
        wynik: { plik: "obiad.pdf", opis: "Przepis z listą zakupów" },
      },
      {
        tresc: "Znajdź gwarancję na pralkę",
        kroki: ["Szukaj w swoich dokumentach"],
        wynik: { plik: "gwarancja-pralka.pdf", opis: "Znaleziona w Twoich plikach" },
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
        tresc: "Zaplanuj sobotę w Kazimierzu",
        kroki: ["Szukaj w sieci", "Napisz dokument"],
        wynik: { plik: "sobota-kazimierz.pdf", opis: "Plan dnia z godzinami i adresami" },
      },
      {
        tresc: "Zrób notatkę z zebrania",
        kroki: ["Spisz nagranie", "Napisz dokument"],
        wynik: { plik: "notatka-z-zebrania.docx", opis: "Streszczenie i lista zadań" },
      },
      {
        tresc: "Wpisz wizytę u dentysty do kalendarza",
        kroki: ["Wpisz wydarzenie"],
        wynik: { plik: "Wizyta w kalendarzu", opis: "Z przypomnieniem dzień wcześniej" },
      },
    ],
  },
];

/** Wszystkie polecenia po kolei — kolejność przełączania pokazu. */
export const WSZYSTKIE_POLECENIA = TEMATY_POLECEN.flatMap((temat, t) =>
  temat.polecenia.map((polecenie, p) => ({ temat: t, polecenie: p, tresc: polecenie.tresc })),
);
