// Treść strony produktu. Źródło: landing/LANDING_PAGE_SPEC.md, rozdz. 7 (dokument wiążący).

// Liczba narzędzi pochodzi z rejestru agenta – wpisana ręcznie rozjechałaby się z aplikacją.
import { LICZBA_PROGRAMOW } from "../dane/narzedzia";
import { OPIS_DANYCH_POZA_SERWEREM } from "../dane/opis-danych";

/** Znak nad hasłami pierwszego ekranu. */
export const HERO_MARKA = "Nexus.";

/** Warianty pierwszego ekranu zmieniane w pętli (brzmienia właściciela z 1.10.2026). */
export const HERO_WARIANTY = [
  {
    haslo: "Jedna aplikacja. Nieskończone możliwości.",
    podhaslo: "Technologia, która pracuje za Ciebie.",
    akapit: "Nexus wykonuje pracę od początku do końca, dzięki czemu możesz skupić się na tym, co naprawdę ważne.",
  },
  {
    haslo: "Przyszłość zaczyna się teraz.",
    podhaslo: "Inteligencja dostępna na żądanie.",
    akapit:
      "Nexus łączy nowoczesną technologię z codziennymi potrzebami. Pomaga tworzyć, organizować, analizować i podejmować decyzje szybciej, dzięki czemu możesz skupić się na tym, co naprawdę ważne.",
  },
  {
    haslo: "Czas jest najcenniejszym zasobem.",
    podhaslo: "Wykorzystaj go na to, co naprawdę ważne.",
    akapit:
      "Nexus przejmuje zadania, organizuje procesy, analizuje informacje i pomaga osiągać cele szybciej. Ty zyskujesz więcej czasu na pracę, rodzinę, rozwój i wszystko to, co ma dla Ciebie największe znaczenie.",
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
 * Nagłówki dziesięciu sekcji opowieści strony, w kolejności wyświetlania (brzmienia właściciela
 * z 1.10.2026). Nagłówki bez kropki na końcu (decyzja 2.11), akapity dosłownie. Prywatność,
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

export const HERO_FAKTY = [
  // Pierwsza kapsuła niesie główny przekaz strony – ma stać w pierwszym ekranie,
  // a nie dopiero w sekcji różnic w połowie strony.
  "Opisujesz wynik, dostajesz plik",
  `${LICZBA_PROGRAMOW} programów w jednej rozmowie`,
  "Wejście bez rejestracji",
  "Pliki do 2 GB",
  "Windows, Android, iPhone",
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
    tytul: "Stara odbitka",
    opis: "Wyblakły skan z 1974 roku. Nexus ogląda zdjęcie i planuje kolejne kroki.",
    znacznik: "Analiza zdjęcia · 800 × 800 px",
  },
  {
    numer: "2",
    tytul: "Kolory wracają",
    opis: "Nexus poprawia kolory, kontrast i ostrość. Bez programu graficznego po Twojej stronie.",
    znacznik: "Korekta zdjęcia · kolory, kontrast, ostrość",
  },
  {
    numer: "3",
    tytul: "Cztery razy większe",
    opis: "Powiększenie AI z odtworzeniem szczegółów – ostro nawet na dużym wydruku.",
    znacznik: "Powiększenie AI · 800 → 3200 px",
  },
  {
    numer: "4",
    tytul: "Kartka urodzinowa",
    opis: "Zdjęcie trafia na kartkę A5 z życzeniami. Plik PDF pobierasz gotowy do druku.",
    znacznik: "kartka-babcia-80.pdf · A5 · gotowa do druku",
  },
];

export type Rodzaj = "zycie" | "praca";

export interface Karta {
  rodzaj: Rodzaj;
  naglowek: string;
  opis: string;
  narzedzia: string;
  szeroka?: boolean;
}

/** Funkcje – siatka bento. Kolejność kart idzie za odbiorcami: najpierw przykłady dla osoby prowadzącej
 * dom i jednoosobową firmę (decyzja 2.9), potem dla małego biura; na końcu to, co wymaga
 * dodatkowego programu albo znajomości repozytorium, bo dla obu grup jest dodatkiem, nie wejściem. */
export const KARTY: Karta[] = [
  {
    rodzaj: "zycie",
    naglowek: "Bajka na dobranoc, czytana na głos",
    opis: "Mów, zamiast pisać. Nexus słucha po polsku i czyta odpowiedź na głos – także bajkę o smoku, który bał się ciemności.",
    narzedzia: "Tryb rozmowy głosowej · czytanie odpowiedzi na głos",
    szeroka: true,
  },
  {
    rodzaj: "praca",
    naglowek: "Logo, ulotka i plakat do druku",
    opis: "Opisujesz, co ma powstać. Odbierasz projekt w trzech postaciach: PNG do sieci, SVG do edycji, PDF do druku.",
    narzedzia: "design_vector · design_compose",
  },
  {
    rodzaj: "zycie",
    naglowek: "Sobota w Kazimierzu",
    opis: "Weekend, przeprowadzka, plan treningów – w PDF albo w arkuszu.",
    narzedzia: "write_document",
  },
  {
    rodzaj: "praca",
    naglowek: "Krzywe zdjęcie faktury. Czysty PDF",
    opis: "Nexus prostuje skan, rozpoznaje tekst po polsku i wypisuje kwotę z terminem. Z 300 zdjęć składa jedną tabelę.",
    narzedzia: "enhance_document_scan · ocr_documents",
  },
  {
    rodzaj: "zycie",
    naglowek: "312 zdjęć z wakacji. Jedno polecenie",
    opis: "Korekta, zmniejszenie do wysyłki rodzinie, archiwum ZIP i zapis w chmurze.",
    narzedzia: "enhance_photo · convert_images · create_archive · cloud_save",
  },
  {
    rodzaj: "praca",
    naglowek: "Pismo do ubezpieczyciela",
    opis: "Dołączasz dokumenty sprawy i mówisz, o co chodzi. Wracasz z gotowym pismem w DOCX i PDF.",
    narzedzia: "ocr_documents · write_document",
  },
  {
    rodzaj: "zycie",
    naglowek: "Kolacja z tego, co w lodówce",
    opis: "Wypisujesz, co masz w lodówce, i dostajesz przepis z listą zakupów. Zmieniasz zdanie – Nexus pamięta całą rozmowę.",
    narzedzia: "web_search · write_document",
  },
  {
    rodzaj: "zycie",
    naglowek: "Filmik ze zdjęć z wakacji",
    opis: "Wskazujesz zdjęcia i klipy, Nexus składa z nich film z napisami i podkładem. Wynik nadaje się na telefon i na ekran.",
    narzedzia: "video_compose · video_to_gif",
  },
  {
    rodzaj: "zycie",
    naglowek: "Strona dla klubu. Adres jeszcze tego dnia",
    opis: "Opisujesz, co ma być na stronie, i oglądasz ją na żywo. Publikujesz samodzielnie, a strona staje pod adresem /s/nazwa-strony/.",
    narzedzia: "site_write_file · site_save_version · site_publish",
  },
  {
    rodzaj: "zycie",
    naglowek: "Tło wycięte, obiekt starty z kadru",
    opis: "Wytnij tło, wstaw nowe, usuń z kadru to, co przeszkadza. Mówisz, co ma zniknąć – resztę robi Nexus.",
    narzedzia: "remove_background · change_background · erase_objects",
  },
  {
    rodzaj: "zycie",
    naglowek: "Instrukcja po niemiecku. Czytasz po polsku",
    opis: "Tłumaczenie DOCX, PPTX i PDF z zachowaniem układu – tabele, podpisy i numeracja zostają na swoim miejscu.",
    narzedzia: "translate_document",
  },
  {
    rodzaj: "praca",
    naglowek: "Godzina nagrania. Jedna strona notatek",
    opis: "Transkrypcja, streszczenie i lista zadań z każdego spotkania.",
    narzedzia: "transcribe_audio · write_document",
  },
  {
    rodzaj: "praca",
    naglowek: "Skrzynka odpisana. Termin w kalendarzu",
    opis: "Nexus czyta pocztę, szuka w niej konkretnej sprawy i pisze odpowiedź. Wysyła dopiero wtedy, gdy ją przeczytasz i klikniesz „Wyślij”.",
    narzedzia: "mail_search · mail_read · mail_draft · calendar_create",
  },
  {
    rodzaj: "praca",
    naglowek: "Pytasz własnymi słowami",
    opis: "Wyszukiwanie po znaczeniu we wszystkich zaindeksowanych dokumentach. Dostajesz fragment i źródło.",
    narzedzia: "index_documents · search_documents",
  },
  {
    rodzaj: "praca",
    naglowek: "Pliki pod tym samym dachem",
    opis: "Chmura osobista pod adresem Nexusa, jedno logowanie, pliki i wyniki w jednym miejscu. Synchronizacja z komputerem i telefonem – od planu Pro.",
    narzedzia: "cloud_browse · cloud_import · cloud_save",
  },
  {
    rodzaj: "praca",
    naglowek: "Temat zbadany. Każde zdanie ze źródłem",
    opis: "Nexus przegląda strony i prace naukowe, zapisuje materiał w bazie wiedzy i oddaje raport z przypisami – bez wklejania odsyłaczy po kolei.",
    narzedzia: "web_search · web_fetch_page · scholar_search · knowledge_save",
  },
  {
    rodzaj: "praca",
    naglowek: "Sięga do Twojego komputera",
    opis: "Po połączeniu komputera przez Nexus Desktop znajdzie plik na dysku, sprawdzi stan sprzętu i zrobi zrzut okna. Polecenie, które coś zmienia, czeka na Twoją zgodę.",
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
    opis: "Życie codzienne: lista zakupów z jednego zdania, odnowione zdjęcie babci, bajka czytana na dobranoc.",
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
    opis: "Praca zawodowa: poczta i terminy, badanie tematu z przypisami, projekt graficzny, strona i kod.",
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
    tytul: "Praca agenta na widoku",
    opis: "Każdy krok ma nazwę narzędzia, stan i czas. Widzisz, co się dzieje, i możesz przerwać.",
  },
  {
    plik: "/ruch/czat-strumien.mp4",
    tytul: "Odpowiedź pisana na żywo",
    opis: "Tekst pojawia się zdanie po zdaniu, bez skoków układu i migania.",
  },
  {
    plik: "/ruch/upuszczanie-pliku.mp4",
    tytul: "Pliki prosto do rozmowy",
    opis: "Przeciągnij dokument, zdjęcie albo nagranie – Nexus przyjmuje je w miejscu upuszczenia.",
  },
  {
    plik: "/ruch/pasek-paleta.mp4",
    tytul: "Paleta poleceń Ctrl K",
    opis: "Wszystko, co Nexus potrafi, w jednym polu – bez zdejmowania rąk z klawiatury.",
  },
];

export const GWARANCJE = [
  {
    tytul: "Twoja przestrzeń, tylko Twoja",
    opis: "Własna przestrzeń w chmurze Nexusa: 1 GB w planie Osobistym, 2 GB w Pro, 2 GB na osobę w Grupie. Tylko Ty widzisz swoje pliki, wyniki i historię rozmów. Usuniesz je w dowolnej chwili.",
  },
  {
    tytul: "Serwer stoi w Unii Europejskiej",
    opis: `Rozpoznawanie tekstu, poprawę zdjęć, transkrypcję i wyszukiwanie po znaczeniu wykonuje serwer Nexusa. ${OPIS_DANYCH_POZA_SERWEREM}`,
  },
  {
    tytul: "Zamknięty zestaw uprawnień",
    opis: `Agent sięga wyłącznie po narzędzia Nexusa i programy serwera uruchamiane w odizolowanej piaskownicy, i pracuje w Twojej przestrzeni. Do cudzych kont nie ma wstępu. Do sieci wychodzi wtedy, gdy poprosisz o zbadanie tematu.`,
  },
  {
    tytul: "Bezpieczne logowanie",
    opis: "Hasło chronione algorytmem Argon2, sesja w bezpiecznym ciasteczku, połączenie wyłącznie przez HTTPS.",
  },
];

export const LICZBY = [
  { liczba: String(LICZBA_PROGRAMOW), podpis: "programów serwera do pracy agenta" },
  { liczba: "2 GB", podpis: "największy plik" },
  { liczba: "6 h", podpis: "najdłuższe zadanie badawcze" },
  // Bez liczby głosów czytających: katalog głosów pobiera się z usługi mowy i zmienia bez
  // naszego udziału, więc liczba na stronie rozjeżdżałaby się z aplikacją.
  { liczba: "15", podpis: "modułów w aplikacji" },
];

/**
 * „Czym to się różni od czatu z AI” – odpowiedź na pytanie, które gość zadaje przed cennikiem.
 * Każda różnica ma pokrycie w rejestrze narzędzi albo w module aplikacji.
 */
export const ROZNICE = [
  {
    tytul: "Kończy gotowym plikiem",
    opis: `Nie instrukcja, tylko PDF, DOCX, XLSX, archiwum ZIP albo poprawione zdjęcie – prosto do druku, do księgowej albo do rodziny. Pracę wykonuje agent ${LICZBA_PROGRAMOW} programami serwera.`,
  },
  {
    tytul: "Pamięta Twoje pliki",
    opis: "Dokumenty, nagrania i notatki czekają w Twojej przestrzeni i znajdują się po znaczeniu. Umowę wgrywasz raz, a nie trzy razy.",
  },
  {
    tytul: "Widzisz każdy krok",
    opis: "Każdy krok ma nazwę narzędzia i czas, a zadanie zatrzymasz w każdej chwili – na komputerze klawiszem Esc. Pracujesz pod pełną kontrolą.",
  },
  {
    tytul: "Jedno okno zamiast sześciu",
    opis: "Rozmowa, poczta, kalendarz, chmura, dokumenty i badania obok siebie, pod jednym logowaniem. Koniec z przeskakiwaniem między kartami.",
  },
];

/** Para „przed i po” w sekcji „Jak to działa”: materiał zespołu Danaco (przykład poglądowy, `public/przyklady`). */
export const PRZED_I_PO = {
  przed: { src: "/przyklady/zdjecie-przed.webp", alt: "Wyblakła odbitka w sepii: uśmiechnięta kobieta w ogrodzie, kolory zszarzałe, obraz miękki i ziarnisty", szerokosc: 800, wysokosc: 800 },
  po: { src: "/przyklady/zdjecie-po.webp", alt: "To samo zdjęcie odnowione: żywe kolory ogrodu, ostra twarz, wyraźne szczegóły swetra", szerokosc: 800, wysokosc: 800 },
  podpis: "Przykład poglądowy zespołu Danaco: tak wraca do życia wyblakła odbitka.",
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
    tytul: "Kartka do druku",
    opis: "Odnowione zdjęcie złożone w kartkę A5 z życzeniami. Otwierasz i drukujesz.",
    format: "PDF",
    adres: "/przyklady/kartka-urodzinowa-a5.pdf",
  },
  {
    tytul: "Arkusz z faktur",
    opis: "Data, kontrahent, numer, netto, VAT i brutto w jednej tabeli, z sumą na dole.",
    format: "XLSX",
    adres: "/przyklady/zestawienie-faktur.xlsx",
  },
  {
    tytul: "Notatka z nagrania",
    opis: "Streszczenie, ustalenia i lista zadań z kilkuminutowej rozmowy zespołu.",
    format: "DOCX",
    adres: "/przyklady/notatka-ze-spotkania.docx",
  },
];

/** „Kto tworzy Nexusa”: autor jak na stronie /portal/s/autor; adres kontaktowy z `portal/sprzedawca.ts`, bez danych spółki. */
export const TWORCA_NEXUSA = {
  autor: "Dariusz Naharnowicz",
  zajawka: "Danaco Group tworzy Danaco Nexus, a autor odpowiada na Twoje wiadomości wprost.",
};

// „Widzisz każdy krok” mówi już karta w sekcji różnic – na jednej stronie ten nagłówek pada raz.
export const ZASADY = [
  { tytul: "Zatrzymasz w każdej chwili", opis: "Przycisk zatrzymania, na komputerze klawisz Esc." },
  { tytul: "Wyniki w otwartych formatach", opis: "PDF, DOCX, TXT, XLSX i archiwum ZIP – otwierasz je, czym chcesz." },
];

// Pasek faktów pod liczbami: to, co czytelnik może sprawdzić i co dotyczy jego pracy –
// bez nazw silników i modeli, które nic mu nie mówią.
export const TECHNOLOGIE = [
  "Serwer w UE",
  "Połączenie HTTPS",
  "Hasło chronione Argon2",
  "OCR z językiem polskim",
  "Chmura osobista",
  "Wyszukiwanie po znaczeniu",
  "Napisy SRT i VTT",
  "Eksport PDF, DOCX, XLSX",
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
    dlaKogo: "Twój asystent do pism, skanów, zdjęć i nagrań. Mówisz, co ma powstać, a odbierasz gotowy plik.",
    cena: "Cena w pełnym cenniku",
    przycisk: "Zacznij 7 dni próbnych",
    zawartosc: [
      "Rozmowa pisana i głosowa z Nexusem",
      "Dokumenty, zdjęcia i nagrania – wynikiem jest plik",
      "OCR skanów z językiem polskim",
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
    dlaKogo: "Dla osób, które pracują z Nexusem codziennie: więcej zadań naraz, wersje plików i synchronizacja z urządzeniami.",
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
    dlaKogo: "Dla rodziny, wspólników albo małego zespołu. Każdy ma własne konto, a zakres pracy jest wspólny.",
    cena: "Cena w pełnym cenniku",
    przycisk: "Wybierz plan Grupa",
    zawartosc: [
      "Wszystko z planu Pro",
      "Własne konto i 2 GB przestrzeni dla każdej osoby",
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
      "W Twojej przestrzeni w chmurze Nexusa. Ile miejsca, rozstrzyga plan: 100 MB przez pierwsze 7 dni, 1 GB w planie Osobistym, 2 GB w Pro i 2 GB na osobę w Grupie. Trafiają tam przesłane pliki, wyniki pracy, historia rozmów i indeks wiedzy. Przestrzeń jest przypisana do Twojego konta: nikt inny, kto korzysta z Nexusa, nie zobaczy jej zawartości.",
  },
  {
    pytanie: "Czy muszę coś instalować?",
    odpowiedz:
      "Nie musisz. Nexus działa w zwykłej karcie przeglądarki. Jeśli wolisz własne okno z ikoną na pulpicie i ekranie głównym, dodajesz je z przeglądarki w kilka sekund – sklep z aplikacjami nie jest potrzebny.",
  },
  {
    pytanie: "Czy to działa jak zwykła aplikacja?",
    odpowiedz:
      "Tak. Nexus otwiera się we własnym oknie, bez paska adresu, ma ikonę na pulpicie lub ekranie głównym i widać go w przełączniku aplikacji. Nowe wersje instalują się w tle – po aktualizacji zobaczysz krótki komunikat. Na Androidzie możesz też udostępniać do Nexusa pliki z innych aplikacji.",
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
      "Od jednego własnego zadania. Wejdź na danaco-nexus.pl/wyprobuj, wgraj skan albo nagranie i napisz jednym zdaniem, co ma z niego powstać. Plik odbierzesz w tej samej rozmowie. Gdy wynik Cię przekona, załóż zwykłe konto. Konto próbne znika po 2 dniach, a jego rozmów i plików nie przenosimy – to, co chcesz zachować, pobierz przed rejestracją.",
  },
  {
    pytanie: "Co Nexus liczy u siebie?",
    odpowiedz:
      `Rozpoznawanie tekstu ze skanów, powiększanie zdjęć, transkrypcję nagrań i wyszukiwanie po znaczeniu wykonuje serwer Nexusa w Unii Europejskiej. Rozumowanie i plan zadania prowadzi silnik Nexusa. ${OPIS_DANYCH_POZA_SERWEREM} Niczego nie wybierasz – przy przeciążeniu Nexus przechodzi na silnik zapasowy.`,
  },
  {
    pytanie: "Czy OCR dobrze radzi sobie z polskim tekstem?",
    odpowiedz:
      "Tak, OCR pracuje ze słownikiem języka polskiego. Przed rozpoznaniem Nexus prostuje strony, usuwa szum i rozjaśnia obraz. Wynik wygląda jak oryginał, ale da się w nim szukać: PDF albo tekst w DOCX i TXT. Druk rozpoznaje się wyraźnie lepiej niż pismo odręczne.",
  },
  {
    pytanie: "Jakie są limity plików i zadań?",
    odpowiedz:
      "Jeden plik może mieć do 2 GB – niezależnie od planu. Przestrzeń całego konta zależy już od planu: 1 GB w Osobistym, 2 GB w Pro, 2 GB na osobę w Grupie. Zwykłe zadanie trwa najwyżej 2 godziny, a raport badawczy – do 6 godzin.",
  },
  {
    pytanie: "Czym jest chmura osobista?",
    odpowiedz:
      "To Twój dysk w Nexusie: przechowuje pliki i wyniki pracy, a asystent pobiera z niego pliki i zapisuje w nim wyniki. W planach Pro i Grupa dostajesz też własne konto pod adresem cloud.danaco-nexus.pl – z synchronizacją z komputerem i telefonem i udostępnianiem. Logujesz się raz: sesja Nexusa otwiera też chmurę.",
  },
  {
    pytanie: PYTANIE_O_CENE,
    // Kwoty dopisuje `landing/ceny.ts` z `GET /api/platnosci/cennik` – tu tylko zdanie,
    // które jest prawdą także wtedy, gdy cennik się nie wczyta.
    odpowiedz:
      "Każdy z trzech planów jest płatny miesięcznie. Plan Osobisty zaczyna się od 7 dni próbnych: kartę podajesz od razu, a po tym czasie subskrypcja przechodzi w płatną. Rezygnację składasz w dowolnym dniu okresu próbnego. Aktualne ceny wszystkich planów są w cenniku na tej stronie.",
  },
  {
    pytanie: "Jak Nexus chroni dostęp do moich danych?",
    odpowiedz:
      "Hasło chroni algorytm Argon2, a sesja żyje w ciasteczku, do którego skrypty stron nie mają dostępu. Każda zmiana na koncie wymaga dodatkowego potwierdzenia z aplikacji, więc obca strona nie podszyje się pod Twoją sesję. Rozmowy, pliki i skrzynka należą do jednego konta, a agent pracuje tylko w jego granicach.",
  },
  {
    pytanie: "Czy mogę wyeksportować swoje dane?",
    odpowiedz:
      "Tak. Pliki i wyniki pobierzesz w każdej chwili, pojedynczo albo jako archiwum ZIP. Katalogi chmury synchronizujesz na dysk komputera. Wyniki powstają w standardowych formatach (PDF, DOCX, TXT, XLSX), więc nic nie jest zamknięte w Nexusie.",
  },
  {
    pytanie: "Czy mogę przerwać zadanie w trakcie?",
    odpowiedz:
      "Tak. Przycisk zatrzymania (na komputerze także klawisz Esc) kończy całe zadanie wraz ze wszystkimi uruchomionymi narzędziami. Pliki przesłane do rozmowy zostają.",
  },
  {
    pytanie: "Czy Nexus działa bez internetu?",
    odpowiedz:
      "Okno otworzy się bez połączenia, ale zadania wykonuje serwer, więc do pracy potrzebny jest internet.",
  },
  {
    pytanie: "Czy mogę zobaczyć Nexusa bez zakładania konta?",
    odpowiedz:
      "Tak. Pod adresem danaco-nexus.pl/wyprobuj otwiera się ta sama aplikacja, z której korzystają klienci: rozmowa, pliki i narzędzia. Konto próbne zakłada się w tle. Bez rejestracji, bez podawania adresu poczty i bez karty. Konto próbne ma własny, ograniczony zakres pracy i po dwóch dniach znika razem z rozmowami i plikami. Zwykłe konto zakładasz od nowa, więc to, co chcesz zachować, pobierz wcześniej.",
  },
  {
    pytanie: "Czy Nexus obsłuży moją pocztę i kalendarz?",
    odpowiedz:
      "Tak. Podłączasz konta IMAP i SMTP – także kilka naraz, z własnymi podpisami. Nexus czyta skrzynkę, wyszukuje w niej sprawy i przygotowuje odpowiedzi, ale wiadomość trafia do „Oczekujących”: wysyłasz ją Ty, przyciskiem. Kalendarz działa przez CalDAV chmury osobistej – w planach Pro i Grupa terminy widać też w telefonie.",
  },
  {
    pytanie: "Czy Nexus szuka w internecie?",
    odpowiedz:
      "Wtedy, gdy o to poprosisz. Moduł Badania przegląda strony i prace naukowe, zapisuje źródła w bazie wiedzy i składa raport z przypisami. Podczas zwykłej rozmowy agent do sieci nie wychodzi.",
  },
  {
    pytanie: "Co Nexus może zrobić na moim komputerze?",
    odpowiedz:
      "Tyle, ile mu pozwolisz – i dopiero wtedy, gdy włączysz połączenie z komputerem. Agent znajdzie wtedy plik na dysku, odczyta go, sprawdzi stan sprzętu i zrobi zrzut okna. Polecenie, które zmienia system, wstrzymuje się i czeka na Twoją zgodę. Dopóki połączenia nie włączysz, Twój komputer pozostaje poza zasięgiem.",
  },
  {
    pytanie: "Czy Nexus zbuduje stronę internetową?",
    odpowiedz:
      "Tak. Opisujesz, co ma być na stronie, i oglądasz szkic na żywo w module Strony. Każda wersja zostaje zapisana, więc wrócisz do poprzedniej. Publikację zatwierdzasz samodzielnie – agent może o nią tylko poprosić. Strona staje pod adresem /s/nazwa-strony/; własnej domeny Nexus nie podpina.",
  },
  {
    pytanie: "Czy mogę mówić do Nexusa po polsku?",
    odpowiedz:
      "Tak, w obie strony. Dyktujesz, zamiast pisać, a odpowiedź Nexus czyta na głos po polsku. Rozmowę głosową prowadzisz na komputerze i w telefonie: w kuchni, w samochodzie i przy czytaniu dziecku bajki. Wykonanie zadania wymaga połączenia z Nexusem.",
  },
];
