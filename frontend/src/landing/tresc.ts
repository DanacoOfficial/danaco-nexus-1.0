// Treść strony produktu. Źródło: landing/LANDING_PAGE_SPEC.md, rozdz. 7 (dokument wiążący).

// Liczba narzędzi pochodzi z rejestru agenta – wpisana ręcznie rozjechałaby się z aplikacją.
import { LICZBA_PROGRAMOW } from "../dane/narzedzia";
import { OPIS_DANYCH_POZA_SERWEREM } from "../dane/opis-danych";

/** Znak nad hasłami pierwszego ekranu. */
export const HERO_MARKA = "Nexus.";

/** Warianty pierwszego ekranu zmieniane w pętli (brzmienia właściciela): hasło i podhasło. */
export const HERO_WARIANTY = [
  {
    haslo: "Jedna aplikacja. Nieskończone możliwości.",
    podhaslo: "Technologia, która pracuje za Ciebie.",
  },
  {
    haslo: "Przyszłość zaczyna się teraz.",
    podhaslo: "Inteligencja dostępna na żądanie.",
  },
  {
    haslo: "Czas jest najcenniejszym zasobem.",
    podhaslo: "Wykorzystaj go na to, co naprawdę ważne.",
  },
] as const;

export interface WstepSekcji {
  /** Identyfikator kotwicy sekcji na stronie (`id` elementu `<section>`). */
  id: string;
  tytul: string;
  podtytul: string;
  akapit: string;
}

/**
 * Nagłówki dziesięciu sekcji opowieści strony, w kolejności wyświetlania (brzmienia
 * właściciela). Nagłówki bez kropki na końcu (decyzja 2.11), akapity dosłownie. Prywatność,
 * Instalacja, Zaufanie, Cennik i Pytania stoją między sekcją 9 a 10 i mają własne nagłówki.
 */
export const WSTEPY_SEKCJI = {
  wszystko: {
    id: "przyklady",
    tytul: "Wszystko, czego potrzebujesz. W jednym miejscu",
    podtytul: "Jedna aplikacja. Nieskończone możliwości",
    akapit:
      "Nexus został stworzony po to, aby uprościć codzienność i pracę. Tworzy grafiki, filmy, dokumenty i prezentacje, buduje strony internetowe, sklepy e-commerce, aplikacje oraz zaawansowane systemy biznesowe. Pomaga w realizacji projektów zawodowych, organizacji codziennych obowiązków i rozwiązywaniu problemów. Niezależnie od tego, czy prowadzisz firmę, rozwijasz własne pomysły czy organizujesz życie prywatne, Nexus dostarcza narzędzia i wsparcie w jednym miejscu.",
  },
  praca: {
    id: "funkcje",
    tytul: "Stworzony do pracy",
    podtytul: "Realizuj projekty szybciej niż kiedykolwiek wcześniej",
    akapit:
      "Od pojedynczych dokumentów po rozbudowane projekty biznesowe. Nexus pomaga przygotowywać oferty, raporty, prezentacje, analizy i strategie. Buduje strony internetowe, sklepy internetowe, systemy CRM, platformy PMS oraz aplikacje dostosowane do konkretnych potrzeb. Dzięki wsparciu inteligentnych agentów możesz skupić się na rozwoju firmy, obsłudze klientów i podejmowaniu decyzji, podczas gdy Nexus zajmuje się realizacją zadań.",
  },
  zycie: {
    id: "zycie",
    tytul: "Stworzony również do życia",
    podtytul: "Technologia, która wspiera każdego dnia",
    akapit:
      "Nexus nie kończy pracy po zamknięciu biura. Pomaga organizować codzienne obowiązki, planować podróże, znajdować najlepsze oferty, przygotowywać harmonogramy i zarządzać czasem. Może wyszukać restaurację, zamówić jedzenie na dowóz, zaplanować wakacje lub pomóc rozwiązać problem, który od dawna odkładasz na później. To wsparcie dostępne zawsze wtedy, gdy go potrzebujesz.",
  },
  tworczosc: {
    id: "tworczosc",
    tytul: "Twórczość bez granic",
    podtytul: "Od pomysłu do gotowego dzieła",
    akapit:
      "Opisz efekt, który chcesz osiągnąć, a Nexus pomoże go zrealizować. Tworzy grafiki, montuje filmy, generuje muzykę, projektuje identyfikację wizualną i przygotowuje materiały promocyjne. Może stworzyć logo dla nowej marki, kampanię reklamową dla firmy lub film podsumowujący ważne wydarzenie. Dzięki temu proces tworzenia staje się szybszy, prostszy i dostępny dla każdego.",
  },
  zespol: {
    id: "narzedzia",
    tytul: "Twój cyfrowy zespół ekspertów",
    podtytul: "Specjaliści dostępni zawsze, gdy ich potrzebujesz",
    akapit:
      "Programista, grafik, analityk, copywriter, projektant, konsultant i osobisty asystent. Nexus łączy kompetencje wielu specjalistów w jednym środowisku. Zamiast szukać odpowiednich narzędzi i usług, możesz zlecić zadanie jednej platformie, która dobierze właściwe rozwiązania i przeprowadzi cały proces od początku do końca.",
  },
  rutyna: {
    id: "ruch",
    tytul: "Mniej obowiązków. Więcej czasu",
    podtytul: "Pozwól technologii przejąć rutynę",
    akapit:
      "Wiele codziennych czynności nie wnosi wartości, a jednocześnie pochłania czas i energię. Nexus pomaga automatyzować powtarzalne zadania, organizować informacje, tworzyć dokumenty i realizować procesy, które wcześniej wymagały wielu godzin pracy. Dzięki temu możesz odzyskać czas i poświęcić go na rozwój, rodzinę, klientów lub odpoczynek.",
  },
  dzialanie: {
    id: "roznice",
    tytul: "Więcej niż sztuczna inteligencja",
    podtytul: "Inteligencja, która działa",
    akapit:
      "Większość narzędzi odpowiada na pytania. Nexus idzie o krok dalej. Analizuje sytuację, planuje działania, wykorzystuje odpowiednie narzędzia i realizuje zadania prowadzące do konkretnego rezultatu. Nie chodzi o zdobycie informacji. Chodzi o wykonanie pracy i osiągnięcie celu.",
  },
  dlaCiebie: {
    id: "filmy",
    tytul: "Dla Ciebie, Twojej firmy i Twojej rodziny",
    podtytul: "Jedna platforma dla całego życia",
    akapit:
      "Nexus wspiera zarówno przedsiębiorców, jak i osoby prywatne. Pomaga prowadzić firmę, rozwijać projekty, organizować codzienne obowiązki i wspierać edukację oraz rozwój najbliższych. Może przygotować prezentację biznesową rano, pomóc dziecku w nauce po południu, a wieczorem przeczytać bajkę na dobranoc. Wszystko w ramach jednego ekosystemu.",
  },
  czas: {
    id: "jak-dziala",
    tytul: "Czas jest najcenniejszym zasobem",
    podtytul: "Wykorzystaj go na to, co naprawdę ważne",
    akapit:
      "Technologia powinna oddawać czas, a nie go zabierać. Nexus przejmuje obowiązki, analizuje informacje, wykonuje zadania i pomaga podejmować decyzje szybciej. Dzięki temu możesz więcej czasu poświęcić rodzinie, klientom, rozwojowi osobistemu, pasjom i wszystkim tym rzeczom, które mają realne znaczenie w Twoim życiu.",
  },
  przyszlosc: {
    id: "przyszlosc",
    tytul: "Przyszłość zaczyna się teraz",
    podtytul: "Inteligencja dostępna na żądanie",
    akapit:
      "Jeszcze niedawno do realizacji wielu zadań potrzebny był cały zespół specjalistów oraz dziesiątki różnych narzędzi. Nexus łączy te możliwości w jednej platformie dostępnej zawsze wtedy, gdy jej potrzebujesz. Pomaga tworzyć, organizować, analizować, rozwijać pomysły i rozwiązywać problemy szybciej niż kiedykolwiek wcześniej. To nowy sposób pracy, tworzenia i codziennego funkcjonowania, zaprojektowany z myślą o przyszłości.",
  },
} satisfies Record<string, WstepSekcji>;

/** Kolejność dziesięciu sekcji opowieści na stronie. */
export const KOLEJNOSC_SEKCJI: WstepSekcji[] = [
  WSTEPY_SEKCJI.wszystko,
  WSTEPY_SEKCJI.praca,
  WSTEPY_SEKCJI.zycie,
  WSTEPY_SEKCJI.tworczosc,
  WSTEPY_SEKCJI.zespol,
  WSTEPY_SEKCJI.rutyna,
  WSTEPY_SEKCJI.dzialanie,
  WSTEPY_SEKCJI.dlaCiebie,
  WSTEPY_SEKCJI.czas,
  WSTEPY_SEKCJI.przyszlosc,
];

/** Odznaki pod przyciskami pierwszego ekranu; odznaka z adresem jest odsyłaczem. */
export const HERO_ODZNAKI: { etykieta: string; adres?: string }[] = [
  { etykieta: "Bez instalacji" },
  { etykieta: "Bez rejestracji", adres: "/wyprobuj" },
  { etykieta: "Działa w przeglądarce" },
  { etykieta: "Windows · Android · iPhone" },
];

export interface Krok {
  numer: string;
  tytul: string;
  opis: string;
  znacznik: string;
}

/** „Jedno zdanie. Cztery kroki.” – droga od wyblakłej odbitki do kartki do druku. */
export const KROKI: Krok[] = [
  {
    numer: "1",
    tytul: "Nexus ocenia zdjęcie",
    opis: "Wyblakła odbitka z 1974 roku. Nexus sprawdza, czego jej brakuje, i planuje kolejne kroki.",
    znacznik: "Oryginał: 800 × 800 pikseli",
  },
  {
    numer: "2",
    tytul: "Kolory wracają do życia",
    opis: "Nexus przywraca kolory, kontrast i ostrość. Nie potrzebujesz do tego żadnego programu graficznego.",
    znacznik: "Kolory, kontrast i ostrość poprawione",
  },
  {
    numer: "3",
    tytul: "Cztery razy większe",
    opis: "Nexus powiększa zdjęcie i odtwarza drobne szczegóły, więc obraz pozostaje ostry nawet na dużym wydruku.",
    znacznik: "Powiększenie z 800 do 3200 pikseli",
  },
  {
    numer: "4",
    tytul: "Kartka na urodziny babci",
    opis: "Odnowione zdjęcie trafia na kartkę A5 z życzeniami. Pobierasz plik PDF i od razu drukujesz.",
    znacznik: "Kartka A5 w PDF, gotowa do druku",
  },
];

export type Rodzaj = "zycie" | "praca";

export interface Karta {
  rodzaj: Rodzaj;
  naglowek: string;
  opis: string;
  /** Plakietka pod opisem: jedna korzyść słowami klienta, bez nazw narzędzi. */
  plakietka: string;
  /**
   * Narzędzia z rejestru agenta, na których stoi obietnica karty (identyfikatory rozdzielone „ · ”).
   * Na stronie się nie wyświetlają – test `nazwyNarzedzi.test.ts` pilnuje, że każde istnieje w katalogu.
   */
  narzedzia: string;
  szeroka?: boolean;
}

/** Funkcje – karty grup. Kolejność kart idzie za odbiorcami: najpierw przykłady dla osoby prowadzącej
 * dom i jednoosobową firmę (decyzja 2.9), potem dla małego biura; na końcu to, co wymaga
 * dodatkowego programu albo znajomości repozytorium, bo dla obu grup jest dodatkiem, nie wejściem. */
export const KARTY: Karta[] = [
  {
    rodzaj: "zycie",
    naglowek: "Bajka na dobranoc czytana na głos",
    opis: "Zamiast pisać, po prostu mów. Nexus słucha po polsku i odpowiada głosem, a wieczorem przeczyta dziecku bajkę o smoku, który bał się ciemności.",
    plakietka: "Rozmowa głosem po polsku",
    narzedzia: "Tryb rozmowy głosowej · czytanie odpowiedzi na głos",
    szeroka: true,
  },
  {
    rodzaj: "praca",
    naglowek: "Grafika gotowa do druku",
    opis: "Opisz logo, ulotkę albo plakat, a Nexus przygotuje projekt w trzech wersjach: PNG do sieci, SVG do dalszej edycji i PDF do druku.",
    plakietka: "Opis → projekt w trzech formatach",
    narzedzia: "design_vector · design_compose",
  },
  {
    rodzaj: "zycie",
    naglowek: "Weekend zaplanowany od rana do wieczora",
    opis: "Wycieczka, przeprowadzka czy plan treningów: Nexus ułoży harmonogram z godzinami i zapisze go w PDF albo w arkuszu.",
    plakietka: "Pomysł → gotowy plan",
    narzedzia: "write_document",
  },
  {
    rodzaj: "praca",
    naglowek: "Faktury bez przepisywania",
    opis: "Wystarczy zdjęcie faktury zrobione telefonem, nawet krzywo. Nexus wyprostuje skan, odczyta polski tekst i wypisze kwotę z terminem płatności. Z setek takich zdjęć złoży jedną przejrzystą tabelę.",
    plakietka: "Skan → gotowy PDF",
    narzedzia: "enhance_document_scan · ocr_documents",
  },
  {
    rodzaj: "zycie",
    naglowek: "Cały album z wakacji jednym poleceniem",
    opis: "Nexus poprawi wszystkie zdjęcia naraz, zmniejszy je do wysyłki, spakuje w archiwum ZIP i zapisze w Twojej chmurze.",
    plakietka: "Album gotowy dla rodziny",
    narzedzia: "enhance_photo · convert_images · create_archive · cloud_save",
  },
  {
    rodzaj: "praca",
    naglowek: "Pismo, które załatwia sprawę",
    opis: "Dołącz dokumenty i opisz sprawę własnymi słowami. Nexus przygotuje rzeczowe pismo do ubezpieczyciela, gotowe do podpisu i wysłania, w formacie DOCX i PDF.",
    plakietka: "Opis sprawy → gotowe pismo",
    narzedzia: "ocr_documents · write_document",
  },
  {
    rodzaj: "zycie",
    naglowek: "Kolacja z tego, co masz w lodówce",
    opis: "Napisz, co masz w lodówce, a Nexus zaproponuje przepis i listę brakujących zakupów. Możesz w każdej chwili zmienić zdanie, bo Nexus pamięta całą rozmowę.",
    plakietka: "Lodówka → przepis i zakupy",
    narzedzia: "web_search · write_document",
  },
  {
    rodzaj: "zycie",
    naglowek: "Film z wakacji gotowy do pokazania",
    opis: "Wskaż zdjęcia i nagrania, a Nexus złoży z nich film z napisami i podkładem dźwiękowym. Obejrzysz go na telefonie i na dużym ekranie.",
    plakietka: "Zdjęcia → film z napisami",
    narzedzia: "video_compose · video_to_gif",
  },
  {
    rodzaj: "zycie",
    naglowek: "Strona internetowa jeszcze dziś",
    opis: "Opisz, co ma się znaleźć na stronie, i oglądaj, jak powstaje. Gdy uznasz, że jest gotowa, opublikujesz ją pod adresem /s/nazwa-strony/.",
    plakietka: "Pomysł → strona w sieci",
    narzedzia: "site_write_file · site_save_version · site_publish",
  },
  {
    rodzaj: "zycie",
    naglowek: "Zdjęcie dokładnie takie, jak chcesz",
    opis: "Nexus wytnie tło, wstawi nowe albo usunie z kadru to, co przeszkadza. Powiedz tylko, co ma zniknąć.",
    plakietka: "Nowe tło bez programu graficznego",
    narzedzia: "remove_background · change_background · erase_objects",
  },
  {
    rodzaj: "zycie",
    naglowek: "Obcy język przestaje być przeszkodą",
    opis: "Nexus przetłumaczy dokument w formacie DOCX, PPTX albo PDF z zachowaniem układu. Tabele, podpisy i numeracja zostają dokładnie tam, gdzie były.",
    plakietka: "Tłumaczenie z zachowaniem układu",
    narzedzia: "translate_document",
  },
  {
    rodzaj: "praca",
    naglowek: "Spotkanie streszczone na jednej stronie",
    opis: "Nexus spisze nagranie spotkania, streści najważniejsze ustalenia i przygotuje listę zadań. Nikt nie musi już notować w trakcie rozmowy.",
    plakietka: "Nagranie → streszczenie i zadania",
    narzedzia: "transcribe_audio · write_document",
  },
  {
    rodzaj: "praca",
    naglowek: "Skrzynka pod kontrolą",
    opis: "Nexus przeczyta pocztę, odnajdzie właściwą sprawę i przygotuje odpowiedź, a ustalony termin wpisze do kalendarza. Wiadomość wyjdzie dopiero wtedy, gdy ją przeczytasz i klikniesz „Wyślij”.",
    plakietka: "Wiadomość → gotowa odpowiedź",
    narzedzia: "mail_search · mail_read · mail_draft · calendar_create",
  },
  {
    rodzaj: "praca",
    naglowek: "Odpowiedzi prosto z Twoich dokumentów",
    opis: "Zapytaj zwykłymi słowami, a Nexus przeszuka dokumenty z Twojej bazy wiedzy według sensu, nie tylko według słów. W odpowiedzi pokaże właściwy fragment i dokument, z którego pochodzi.",
    plakietka: "Pytanie → fragment ze źródłem",
    narzedzia: "index_documents · search_documents",
  },
  {
    rodzaj: "praca",
    naglowek: "Twoje pliki zawsze przy Tobie",
    opis: "Pliki i gotowe wyniki pracy trafiają do Twojej chmury w Nexusie, dostępnej po jednym logowaniu. Od planu Pro zsynchronizujesz je z komputerem i telefonem.",
    plakietka: "Jedna chmura na wszystko",
    narzedzia: "cloud_browse · cloud_import · cloud_save",
  },
  {
    rodzaj: "praca",
    naglowek: "Raport, który sprawdzisz u źródła",
    opis: "Nexus przegląda strony internetowe i prace naukowe, zapisuje zebrany materiał w bazie wiedzy i przygotowuje raport z przypisami. Każdy wniosek możesz sprawdzić w źródle.",
    plakietka: "Temat → raport z przypisami",
    narzedzia: "web_search · web_fetch_page · scholar_search · knowledge_save",
  },
  {
    rodzaj: "praca",
    naglowek: "Twój komputer w zasięgu rozmowy",
    opis: "Gdy połączysz komputer przez Nexus Desktop, Nexus znajdzie plik na dysku, sprawdzi stan sprzętu i zrobi zrzut okna. Każde polecenie, które coś zmienia, czeka na Twoją zgodę.",
    plakietka: "Zmiany tylko za Twoją zgodą",
    narzedzia: "pc_find_files · pc_info · pc_screenshot · pc_powershell",
  },
];

export interface Pora {
  godzina: string;
  pora: string;
  tytul: string;
  opis: string;
  wynik: string[];
}

/** „Jeden dzień z Nexusem” – trzy pory dnia w barwach Aurory. */
export const DZIEN: Pora[] = [
  {
    godzina: "7:40",
    pora: "Rano",
    tytul: "Notatka głosowa w drodze",
    opis: "Nagrywasz, co trzeba dziś załatwić. Nexus zamienia to w listę.",
    wynik: ["Odebrać paczkę z automatu", "Zadzwonić do hydraulika", "Kupić świeczki na tort"],
  },
  {
    godzina: "11:20",
    pora: "W pracy",
    tytul: "Umowa na 14 stron",
    opis: "Potrzebujesz tylko terminów. Nexus czyta całość i wypisuje najważniejsze.",
    wynik: ["Wypowiedzenie 3 miesiące", "Waloryzacja od 1 stycznia", "Kaucja zwrot w 30 dni"],
  },
  {
    godzina: "20:30",
    pora: "Wieczorem",
    tytul: "Bajka o smoku",
    opis: "Zosia chce bajkę. Nexus ją napisze i przeczyta na głos – spokojnie, po polsku.",
    wynik: ["Smok, który bał się ciemności", "Czytanie na głos · 6 min"],
  },
];

export interface FilmPromocyjny {
  /** Identyfikator w atrybutach dostępności i kluczach listy. */
  id: string;
  tytul: string;
  /** Jedno zdanie pod tytułem – czym ten film różni się od drugiego. */
  opis: string;
  /** Plakat pod przyciskiem odtwarzania i jako `poster` odtwarzacza. */
  plakat: string;
  /** Krótka pętla bez dźwięku puszczana pod przyciskiem. */
  zajawka: string;
  /** Źródła odtwarzacza: WebM przed MP4 – przeglądarka bierze pierwsze, które zna. */
  zrodla: { plik: string; typ: string }[];
  /** Napisy WebVTT: kod języka → adres pliku. */
  napisy: { jezyk: string; etykieta: string; plik: string }[];
}

/** Dwa filmy promocyjne: życie codzienne i praca zawodowa. Pliki wstawia frontend/scripts/zasoby.py. */
export const FILMY: FilmPromocyjny[] = [
  {
    id: "dzien",
    tytul: "Jeden dzień z Nexusem",
    opis: "Tak Nexus ułatwia życie codzienne: od listy zakupów, przez odnowione zdjęcie babci, po bajkę czytaną na dobranoc.",
    plakat: "/film/okladka.webp",
    zajawka: "/film/zajawka.webm",
    zrodla: [
      { plik: "/film/nexus-60s.webm", typ: "video/webm" },
      { plik: "/film/nexus-60s.mp4", typ: "video/mp4" },
    ],
    napisy: [
      { jezyk: "pl", etykieta: "Polski", plik: "/film/nexus-60s.pl.vtt" },
      { jezyk: "en", etykieta: "English", plik: "/film/nexus-60s.en.vtt" },
    ],
  },
  {
    id: "praca",
    tytul: "Nexus w pracy",
    opis: "Tak Nexus wspiera pracę zawodową: od poczty i terminów, przez raport ze źródłami, po projekt graficzny, stronę internetową i kod.",
    plakat: "/film/okladka-praca.webp",
    zajawka: "/film/zajawka-praca.webm",
    zrodla: [
      { plik: "/film/nexus-praca-60s.webm", typ: "video/webm" },
      { plik: "/film/nexus-praca-60s.mp4", typ: "video/mp4" },
    ],
    napisy: [
      { jezyk: "pl", etykieta: "Polski", plik: "/film/nexus-praca-60s.pl.vtt" },
      { jezyk: "en", etykieta: "English", plik: "/film/nexus-praca-60s.en.vtt" },
    ],
  },
];

export interface Nagranie {
  plik: string;
  tytul: string;
  opis: string;
}

/** Zachowania interfejsu nagrane w pakiecie ruchu (motion/przyklady). */
export const NAGRANIA: Nagranie[] = [
  {
    plik: "/ruch/agent-status.mp4",
    tytul: "Widzisz, jak Nexus pracuje",
    opis: "Na bieżąco śledzisz każdy etap zadania i w każdej chwili możesz je przerwać.",
  },
  {
    plik: "/ruch/czat-strumien.mp4",
    tytul: "Odpowiedź powstaje na Twoich oczach",
    opis: "Tekst pojawia się płynnie, zdanie po zdaniu, więc nie czekasz na całą odpowiedź.",
  },
  {
    plik: "/ruch/upuszczanie-pliku.mp4",
    tytul: "Plik trafia do rozmowy jednym ruchem",
    opis: "Przeciągnij dokument, zdjęcie albo nagranie do rozmowy, a Nexus od razu weźmie je do pracy.",
  },
  {
    plik: "/ruch/pasek-paleta.mp4",
    tytul: "Wszystko na wyciągnięcie ręki",
    opis: "Skrót Ctrl K otwiera jedno pole, z którego dotrzesz do każdej funkcji Nexusa, nie odrywając rąk od klawiatury.",
  },
];

export const GWARANCJE = [
  {
    tytul: "Twoje pliki, tylko dla Ciebie",
    opis: "Własne miejsce w chmurze Nexusa: 1 GB w planie Osobistym, 2 GB w Pro i 2 GB na osobę w Grupie. Pliki, wyniki i historię rozmów widzisz tylko Ty i możesz je usunąć w dowolnej chwili.",
  },
  {
    tytul: "Serwer w Unii Europejskiej",
    opis: `Odczytywanie tekstu ze skanów, poprawianie zdjęć, spisywanie nagrań i wyszukiwanie w dokumentach odbywają się na serwerze Nexusa. ${OPIS_DANYCH_POZA_SERWEREM}`,
  },
  {
    tytul: "Nexus pracuje w wyznaczonych granicach",
    opis: "Nexus korzysta wyłącznie z własnych narzędzi, uruchamianych w odizolowanym środowisku, i działa tylko na Twoim koncie. Do cudzych kont nie ma dostępu, a do internetu sięga wtedy, gdy poprosisz o zbadanie tematu.",
  },
  {
    tytul: "Bezpieczne logowanie",
    opis: "Hasło przechowujemy w postaci, z której nie da się go odczytać, a połączenie z Nexusem jest zawsze szyfrowane. Sesji logowania nie przejmie żaden obcy skrypt.",
  },
];

export const LICZBY = [
  { liczba: String(LICZBA_PROGRAMOW), podpis: "specjalistycznych programów do Twojej dyspozycji" },
  { liczba: "2 GB", podpis: "tyle może mieć jeden plik" },
  { liczba: "6 h", podpis: "tyle może trwać badanie tematu" },
  // Bez liczby głosów czytających: katalog głosów pobiera się z usługi mowy i zmienia bez
  // naszego udziału, więc liczba na stronie rozjeżdżałaby się z aplikacją.
  { liczba: "15", podpis: "modułów w jednej aplikacji" },
];

/**
 * „Czym to się różni od czatu z AI” – odpowiedź na pytanie, które gość zadaje przed cennikiem.
 * Każda różnica ma pokrycie w rejestrze narzędzi albo w module aplikacji.
 */
export const ROZNICE = [
  {
    tytul: "Gotowy rezultat zamiast instrukcji",
    opis: `Zamiast podpowiedzi, jak coś zrobić, dostajesz gotowy dokument, arkusz albo poprawione zdjęcie, które możesz od razu wydrukować, wysłać księgowej albo pokazać rodzinie. Do pracy Nexus ma ${LICZBA_PROGRAMOW} specjalistycznych programów.`,
  },
  {
    tytul: "Pamięta Twoje dokumenty",
    opis: "Dokumenty, nagrania i notatki zostają na Twoim koncie, a odnajdziesz je, opisując ich treść własnymi słowami. Umowę dodajesz raz i wracasz do niej, kiedy chcesz.",
  },
  {
    tytul: "Pełna kontrola nad pracą",
    opis: "Widzisz każdy etap zadania i możesz je zatrzymać w dowolnej chwili, na komputerze także klawiszem Esc.",
  },
  {
    tytul: "Jedno okno zamiast wielu programów",
    opis: "Rozmowa, poczta, kalendarz, pliki i badania czekają obok siebie, pod jednym logowaniem. Nie musisz już przeskakiwać między kartami i aplikacjami.",
  },
];

/** Para „przed i po” w sekcji „Jak to działa”: materiał zespołu Danaco (przykład poglądowy, `public/przyklady`). */
export const PRZED_I_PO = {
  przed: { src: "/przyklady/zdjecie-przed.webp", alt: "Wyblakła odbitka w sepii: uśmiechnięta kobieta w ogrodzie, kolory zszarzałe, obraz miękki i ziarnisty", szerokosc: 800, wysokosc: 800 },
  po: { src: "/przyklady/zdjecie-po.webp", alt: "Zdjęcie po odnowieniu: żywe kolory ogrodu, ostra twarz, wyraźne szczegóły swetra", szerokosc: 800, wysokosc: 800 },
  podpis: "Przykład poglądowy przygotowany przez zespół Danaco: tak odżywa wyblakła fotografia.",
  plik: { adres: "/przyklady/kartka-urodzinowa-a5.pdf", etykieta: "Pobierz kartkę A5 (PDF)" },
};

export interface PrzykladDoPobrania {
  tytul: string;
  opis: string;
  format: string;
  adres: string;
}

/** Trzy pliki wynikowe do pobrania w sekcji „Zaufanie” – przykłady własne Danaco, bez opinii klientów. */
export const PRZYKLADY_DO_POBRANIA: PrzykladDoPobrania[] = [
  {
    tytul: "Kartka z życzeniami",
    opis: "Odnowione zdjęcie na kartce A5 z życzeniami, gotowej do wydruku.",
    format: "PDF",
    adres: "/przyklady/kartka-urodzinowa-a5.pdf",
  },
  {
    tytul: "Zestawienie faktur",
    opis: "Daty, kontrahenci, numery oraz kwoty netto, VAT i brutto w jednej tabeli, z podsumowaniem na dole.",
    format: "XLSX",
    adres: "/przyklady/zestawienie-faktur.xlsx",
  },
  {
    tytul: "Podsumowanie spotkania",
    opis: "Streszczenie, najważniejsze ustalenia i lista zadań z kilkuminutowej rozmowy zespołu.",
    format: "DOCX",
    adres: "/przyklady/notatka-ze-spotkania.docx",
  },
];

/** „Kto tworzy Nexusa”: autor jak na stronie /portal/s/autor; adres kontaktowy z `portal/sprzedawca.ts`, bez danych spółki. */
export const TWORCA_NEXUSA = {
  autor: "Dariusz Naharnowicz",
  zajawka: "Danaco Nexus powstaje w Danaco Group, a jego autor osobiście odpowiada na Twoje wiadomości.",
};

// „Widzisz każdy krok” mówi już karta w sekcji różnic – na jednej stronie ten nagłówek pada raz.
export const ZASADY = [
  { tytul: "Zatrzymasz w każdej chwili", opis: "Jedno kliknięcie, a na komputerze także klawisz Esc, przerywa każde zadanie." },
  { tytul: "Pliki, które otworzysz wszędzie", opis: "PDF, DOCX, TXT, XLSX i ZIP otworzysz w programach, których używasz na co dzień." },
];

// Pasek faktów pod liczbami: to, co czytelnik może sprawdzić i co dotyczy jego pracy –
// bez nazw silników i modeli, które nic mu nie mówią.
export const TECHNOLOGIE = [
  "Serwer w Unii Europejskiej",
  "Szyfrowane połączenie",
  "Bezpiecznie przechowywane hasła",
  "Odczytywanie polskiego tekstu",
  "Własna chmura na pliki",
  "Wyszukiwanie po sensie",
  "Napisy do filmów",
  "Pliki PDF, DOCX i XLSX",
];

export interface Plan {
  /** Kod planu z katalogu serwera – po nim dobieramy żywą cenę i dostępność zakupu. */
  kod: string;
  nazwa: string;
  znacznik: string;
  dostepny: boolean;
  dlaKogo: string;
  cena: string;
  przycisk: string;
  zawartosc: string[];
}

export const PLANY: Plan[] = [
  {
    kod: "osobisty",
    nazwa: "Osobisty",
    // Znacznik i cena idą za katalogiem planów (backend/nexus/platnosci/plany.py): plan jest
    // płatny od początku, a 7 dni próbnych to tryb tego samego planu, nie osobna oferta.
    znacznik: "7 dni próbnych",
    dostepny: true,
    dlaKogo: "Osobisty asystent do codziennych spraw i pracy. Powiedz, czego potrzebujesz, a otrzymasz gotowy rezultat.",
    cena: "Cena w pełnym cenniku",
    przycisk: "Zacznij 7 dni próbnych",
    zawartosc: [
      "Rozmowa pisana i głosowa z Nexusem",
      "Gotowe pliki z dokumentów, zdjęć i nagrań",
      "Odczytywanie polskiego tekstu ze skanów",
      "Wyszukiwanie w Twoich plikach i notatkach",
      "Cztery zadania naraz",
      // Przestrzeń konta jest jedna i wspólna (`plany.py`: „wspólna dla plików rozmów,
      // chmury osobistej i skrzynek”). „Chmura – 1 GB” czytało się tak, jakby pliki
      // rozmów miały osobny zapas. Poczta podłączona przez IMAP zostaje u dostawcy i tej
      // przestrzeni nie zajmuje – tak samo mówi portal (`portal/tresc.ts`).
      "1 GB na pliki i chmurę – poczta nie zajmuje miejsca",
      "Adres e-mail @nexus.mail.pl – w przygotowaniu",
      "Aplikacja na komputer i telefon",
    ],
  },
  {
    kod: "pro",
    nazwa: "Pro",
    znacznik: "Dostępny",
    dostepny: true,
    dlaKogo: "Dla osób, dla których Nexus jest codziennym narzędziem pracy. Więcej zadań naraz, historia wersji plików i synchronizacja z Twoimi urządzeniami.",
    cena: "Cena w pełnym cenniku",
    przycisk: "Wybierz plan Pro",
    zawartosc: [
      "Wszystko z planu Osobistego",
      "Osiem zadań naraz zamiast czterech",
      "5 razy więcej pracy w miesiącu niż w planie Osobistym",
      "Wersje plików – wracasz do wczorajszej wersji dokumentu",
      "Synchronizacja z komputerem i telefonem",
      "2 GB na pliki i chmurę – poczta nie zajmuje miejsca",
      // Zamiast „automatyzacji według harmonogramu”: katalog planów takiej pozycji nie zna
      // (`platnosci/uprawnienia.py` – „automatyzacje nie mają jeszcze modułu”), a karta
      // planu na stronie sprzedażowej nie może obiecywać czegoś, czego produkt nie robi.
      // Z tego samego powodu adresy @nexus.mail.pl są „w przygotowaniu”: skrzynki ruszają
      // dopiero po testach własnego serwera poczty (docs/poczta/PLAN-USLUGI-POCZTY.md), a własne
      // skrzynki IMAP podłącza się bez limitu planu. Domena zawsze w pełnej postaci – nexus.pl
      // to cudza domena z czynną pocztą.
      "Do 10 adresów e-mail @nexus.mail.pl – w przygotowaniu",
    ],
  },
  {
    kod: "zespol",
    nazwa: "Grupa",
    znacznik: "Dostępny",
    dostepny: true,
    dlaKogo: "Dla rodziny, wspólników i małych zespołów. Każda osoba ma własne konto, a wszyscy korzystają ze wspólnego zakresu pracy.",
    cena: "Cena w pełnym cenniku",
    przycisk: "Wybierz plan Grupa",
    zawartosc: [
      "Wszystko z planu Pro",
      "Własne konto i 2 GB miejsca dla każdej osoby",
      "Wspólny zakres pracy – przedłuża go założyciel grupy",
      "Osiem zadań naraz – kilka osób pracuje jednocześnie",
      "Zapraszasz kolejne osoby adresem e‑mail",
      "Rolę założyciela przekażesz innej osobie",
      // Cena za plan i za każdą osobę stoi w bloku ceny karty i w kalkulatorze grupy
      // (`landing/PlanyCennika.tsx`), więc lista korzyści jej nie powtarza.
    ],
  },
];

/** Pytanie, do którego odpowiedzi `landing/ceny.ts` dopisuje kwoty z cennika serwera. */
export const PYTANIE_O_CENE = "Ile kosztuje Danaco Nexus?";

export const PYTANIA = [
  {
    pytanie: "Gdzie trzymacie moje pliki?",
    odpowiedz:
      "Na Twoim koncie w chmurze Nexusa. Ilość miejsca zależy od planu: 100 MB przez pierwsze 7 dni, 1 GB w planie Osobistym, 2 GB w Pro i 2 GB na osobę w Grupie. Trafiają tam przesłane pliki, wyniki pracy, historia rozmów i baza wiedzy. Ich zawartości nie zobaczy nikt inny, kto korzysta z Nexusa.",
  },
  {
    pytanie: "Czy muszę coś instalować?",
    odpowiedz:
      "Nie musisz. Nexus działa w zwykłej karcie przeglądarki. Jeśli wolisz własne okno z ikoną na pulpicie lub ekranie głównym, dodasz je z przeglądarki w kilka sekund, bez sklepu z aplikacjami.",
  },
  {
    pytanie: "Czy to działa jak zwykła aplikacja?",
    odpowiedz:
      "Tak. Nexus otwiera się we własnym oknie, bez paska adresu, ma ikonę na pulpicie lub ekranie głównym i widać go wśród otwartych aplikacji. Nowe wersje instalują się w tle, a po aktualizacji zobaczysz krótki komunikat. Na Androidzie możesz też przekazywać Nexusowi pliki z innych aplikacji.",
  },
  {
    pytanie: "Na jakich urządzeniach działa Nexus?",
    odpowiedz:
      "Na telefonach z Androidem (Chrome, Edge, Samsung Internet), na iPhonie i iPadzie (Safari) oraz na komputerach z Windows (Edge, Chrome). Na innych komputerach działa w każdej nowoczesnej przeglądarce.",
  },
  {
    pytanie: "Czy moje dane wychodzą poza Nexusa?",
    odpowiedz:
      OPIS_DANYCH_POZA_SERWEREM,
  },
  {
    // Pytanie o pierwszy krok stoi w szóstce widocznej od razu: sekcja pytań jest ostatnim
    // miejscem, w którym czytelnik jeszcze waha się przed wejściem do aplikacji.
    pytanie: "Od czego zacząć?",
    odpowiedz:
      "Od jednego zadania, które naprawdę masz do zrobienia. Wejdź na danaco-nexus.pl/wyprobuj, dodaj skan albo nagranie i napisz jednym zdaniem, czego potrzebujesz. Gotowy plik odbierzesz bez wychodzenia z rozmowy. Gdy efekt Cię przekona, załóż zwykłe konto. Konto próbne znika po 2 dniach, a jego rozmów i plików nie przenosimy, więc to, co chcesz zachować, pobierz przed rejestracją.",
  },
  {
    pytanie: "Co Nexus wykonuje na własnym serwerze?",
    odpowiedz:
      `Odczytywanie tekstu ze skanów, powiększanie zdjęć, spisywanie nagrań i wyszukiwanie w dokumentach wykonuje serwer Nexusa w Unii Europejskiej. Rozumowanie i plan zadania prowadzi silnik Nexusa. ${OPIS_DANYCH_POZA_SERWEREM} Niczego nie musisz wybierać, a gdy główny silnik jest przeciążony, Nexus przechodzi na zapasowy.`,
  },
  {
    pytanie: "Czy Nexus dobrze odczytuje polski tekst ze skanów?",
    odpowiedz:
      "Tak. Odczytywanie tekstu korzysta ze słownika języka polskiego, a zanim Nexus odczyta stronę, prostuje ją, usuwa szum i rozjaśnia obraz. Wynik wygląda jak oryginał, a jednocześnie da się w nim wyszukiwać: dostajesz PDF albo tekst w DOCX i TXT. Druk odczytuje się wyraźnie lepiej niż pismo odręczne.",
  },
  {
    pytanie: "Jakie są limity plików i zadań?",
    odpowiedz:
      "Jeden plik może mieć do 2 GB, niezależnie od planu. Miejsce na całym koncie zależy już od planu: 1 GB w Osobistym, 2 GB w Pro i 2 GB na osobę w Grupie. Zwykłe zadanie trwa najwyżej 2 godziny, a badanie tematu zakończone raportem – do 6 godzin.",
  },
  {
    pytanie: "Czym jest chmura osobista?",
    odpowiedz:
      "To Twój dysk w Nexusie. Przechowuje pliki i wyniki pracy, a Nexus pobiera z niego materiały i zapisuje w nim gotowe pliki. W planach Pro i Grupa dostajesz też własne konto pod adresem cloud.danaco-nexus.pl, z synchronizacją z komputerem i telefonem oraz udostępnianiem plików. Logujesz się raz, bo sesja Nexusa otwiera także chmurę.",
  },
  {
    pytanie: PYTANIE_O_CENE,
    // Kwoty dopisuje `landing/ceny.ts` z `GET /api/platnosci/cennik` – tu tylko zdanie,
    // które jest prawdą także wtedy, gdy cennik się nie wczyta.
    odpowiedz:
      "Każdy z trzech planów jest płatny miesięcznie. Plan Osobisty zaczyna się od 7 dni próbnych: kartę podajesz od razu, a po tym czasie subskrypcja przechodzi w płatną. Zrezygnować możesz w dowolnym dniu okresu próbnego. Aktualne ceny wszystkich planów są w cenniku na tej stronie.",
  },
  {
    pytanie: "Jak Nexus chroni dostęp do moich danych?",
    odpowiedz:
      "Hasło przechowujemy w postaci, z której nie da się go odczytać, a sesja logowania jest niedostępna dla skryptów stron internetowych. Każda zmiana na koncie wymaga dodatkowego potwierdzenia z aplikacji, więc obca strona nie podszyje się pod Ciebie. Rozmowy, pliki i skrzynka należą do jednego konta, a Nexus pracuje wyłącznie w jego granicach.",
  },
  {
    pytanie: "Czy mogę wyeksportować swoje dane?",
    odpowiedz:
      "Tak. Pliki i wyniki pobierzesz w każdej chwili, pojedynczo albo jako archiwum ZIP. Katalogi chmury zsynchronizujesz z dyskiem komputera. Wyniki powstają w popularnych formatach (PDF, DOCX, TXT, XLSX), więc nic nie zostaje zamknięte w Nexusie.",
  },
  {
    pytanie: "Czy mogę przerwać zadanie w trakcie?",
    odpowiedz:
      "Tak. Przycisk zatrzymania, a na komputerze także klawisz Esc, przerywa całe zadanie razem ze wszystkim, co zostało w nim uruchomione. Pliki dodane do rozmowy pozostają na miejscu.",
  },
  {
    pytanie: "Czy Nexus działa bez internetu?",
    odpowiedz:
      "Okno aplikacji otworzy się bez połączenia, ale zadania wykonuje serwer Nexusa, dlatego do pracy potrzebujesz internetu.",
  },
  {
    pytanie: "Czy mogę zobaczyć Nexusa bez zakładania konta?",
    odpowiedz:
      "Tak. Pod adresem danaco-nexus.pl/wyprobuj otworzysz pełną aplikację, z której korzystają klienci: rozmowę, pliki i narzędzia. Konto próbne powstaje po kliknięciu „Zacznij”, bez rejestracji, bez podawania adresu e-mail i bez karty. Ma własny, ograniczony zakres pracy i po dwóch dniach znika razem z rozmowami i plikami. Zwykłe konto zakładasz od nowa, więc to, co chcesz zachować, pobierz wcześniej.",
  },
  {
    pytanie: "Czy Nexus obsłuży moją pocztę i kalendarz?",
    odpowiedz:
      "Tak. Możesz podłączyć swoje skrzynki pocztowe, także kilka naraz, każdą z własnym podpisem. Nexus czyta pocztę, odnajduje sprawy i przygotowuje odpowiedzi, ale każda wiadomość czeka w „Oczekujących”, aż wyślesz ją własnym kliknięciem. Kalendarz działa w Twojej chmurze osobistej, a w planach Pro i Grupa terminy zobaczysz też w telefonie.",
  },
  {
    pytanie: "Czy Nexus szuka w internecie?",
    odpowiedz:
      "Tak, gdy o to poprosisz. Moduł Badania przegląda strony internetowe i prace naukowe, zapisuje źródła w bazie wiedzy i przygotowuje raport z przypisami. Podczas zwykłej rozmowy Nexus nie wychodzi do sieci.",
  },
  {
    pytanie: "Co Nexus może zrobić na moim komputerze?",
    odpowiedz:
      "Tyle, ile mu pozwolisz, i dopiero wtedy, gdy włączysz połączenie z komputerem. Nexus znajdzie wtedy plik na dysku, odczyta go, sprawdzi stan sprzętu i zrobi zrzut okna. Każde polecenie, które coś zmienia w systemie, czeka na Twoją zgodę. Dopóki nie włączysz połączenia, Twój komputer pozostaje poza zasięgiem Nexusa.",
  },
  {
    pytanie: "Czy Nexus zbuduje stronę internetową?",
    odpowiedz:
      "Tak. Opisz, co ma się znaleźć na stronie, a szkic obejrzysz na żywo w module Strony. Każda wersja jest zapisywana, więc zawsze wrócisz do poprzedniej. O publikacji decydujesz Ty, a Nexus może Ci ją jedynie zaproponować. Strona trafia pod adres /s/nazwa-strony/. Własnej domeny Nexus nie podłącza.",
  },
  {
    pytanie: "Czy mogę mówić do Nexusa po polsku?",
    odpowiedz:
      "Tak, w obie strony. Mówisz zamiast pisać, a Nexus odpowiada głosem, po polsku. Rozmowę głosową poprowadzisz na komputerze i w telefonie: w kuchni, w samochodzie albo przy czytaniu dziecku bajki. Do wykonania zadania potrzebne jest połączenie z Nexusem.",
  },
];
