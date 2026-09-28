// Treść strony produktu Nexus. Źródło tekstów: strona produktu w aplikacji (frontend/src/landing/tresc.ts,
// stan 28.09.2026), układ i ruch: prototyp landing/strona. Kwoty, zakres pracy i przestrzeń liczy
// src/lib/cennik.js z src/dane/cennik.json — w tekstach niżej nie ma ich wpisanych ręcznie.
//
// Zasada z aplikacji: strona nie wymienia nazwy modelu, wersji ani dostawcy silnika (dostawców
// wskazuje wyłącznie polityka prywatności).
import { cenyPlanow, krotnoscZakresu, okresProbny, plan, planZProba, przedluzenie, przestrzenPlanow, przestrzenZProba } from "../lib/cennik.js";
import { hostAplikacji } from "../lib/seo.js";
import katalog from "./narzedzia.json";

/**
 * Liczba programów serwera z rejestru agenta — z tego samego pliku co katalog narzędzi
 * (src/dane/narzedzia.json, node narzedzia/przenies-narzedzia.mjs), nie wpisana ręcznie:
 * audyt SEO z 28.09.2026 znalazł na stronach 537 i 1050 naraz.
 */
export const LICZBA_PROGRAMOW = katalog.liczbaProgramow;

// Bez hasła „serwer w Polsce”, dopóki lokalizacja centrum danych nie jest potwierdzona
// (audyt kompleksowy, raport 04, ustalenie 23; plan wdrożenia SEO, decyzja D4).
export const OPIS_STRONY =
  "Osobisty asystent AI, który oddaje gotowy plik: zdjęcia, dokumenty, nagrania, poczta i plany. Mówisz albo piszesz po polsku, co ma powstać — Nexus robi resztę. 7 dni próbnych.";

export const HERO_FAKTY = [
  "Opisujesz wynik, dostajesz plik",
  `${LICZBA_PROGRAMOW} programów w jednej rozmowie`,
  "Wejście bez rejestracji",
  "Pliki do 2 GB",
  "Windows, Android, iPhone",
];

export const ZDANIA_TOR_1 = [
  ["photo-restore", "Odśwież zdjęcie babci"],
  ["read-aloud", "Przeczytaj Zosi bajkę o smoku"],
  ["document", "Streść umowę najmu"],
  ["trip", "Zaplanuj sobotę w Kazimierzu"],
  ["scan", "Przepisz 300 faktur ze skanów"],
  ["chat", "Ułóż obiad z tego, co w lodówce"],
  ["voice-note", "Zrób notatkę z zebrania"],
  ["send", "Odpowiedz na wiadomość od księgowej"],
  ["globe", "Przetłumacz instrukcję z niemieckiego"],
];

export const ZDANIA_TOR_2 = [
  ["search", "Znajdź gwarancję na pralkę"],
  ["image-upscale", "Powiększ zdjęcie z gór do 50 × 70 cm"],
  ["edit", "Napisz pismo do wspólnoty"],
  ["photo", "Zmniejsz 312 zdjęć z wakacji"],
  ["list-checks", "Wypisz terminy z pisma z urzędu"],
  ["image-generate", "Zaprojektuj logo i wizytówkę"],
  ["file-pdf", "Zrób kartkę na 80. urodziny"],
  ["background-remove", "Wytnij tło z tego zdjęcia"],
  ["calendar", "Wpisz wizytę u dentysty do kalendarza"],
];

/** „Jedno zdanie. Cztery kroki.” — droga od wyblakłej odbitki do kartki do druku. */
export const KROKI = [
  { tytul: "Stara odbitka", opis: "Wyblakły skan z 1974 roku. Nexus ogląda zdjęcie i planuje kolejne kroki." },
  { tytul: "Kolory wracają", opis: "Nexus poprawia kolory, kontrast i ostrość. Bez programu graficznego po Twojej stronie." },
  { tytul: "Cztery razy większe", opis: "Powiększenie AI z odtworzeniem szczegółów — ostro nawet na dużym wydruku." },
  { tytul: "Kartka urodzinowa", opis: "Zdjęcie trafia na kartkę A5 z życzeniami. Plik PDF pobierasz gotowy do druku." },
];

/** Zastosowania spoza siatki kart z animacjami (tekst z kart strony produktu w aplikacji). */
export const ZASTOSOWANIA = [
  { rodzaj: "praca", ikona: "image-generate", tytul: "Logo, ulotka i plakat do druku.", opis: "Opisujesz, co ma powstać. Odbierasz projekt w trzech postaciach: PNG do sieci, SVG do edycji, PDF do druku." },
  { rodzaj: "praca", ikona: "send", tytul: "Skrzynka odpisana. Termin w kalendarzu.", opis: "Nexus czyta pocztę, szuka w niej konkretnej sprawy i pisze odpowiedź. Wysyła dopiero wtedy, gdy ją przeczytasz i klikniesz „Wyślij”." },
  { rodzaj: "praca", ikona: "knowledge", tytul: "Temat zbadany. Każde zdanie ze źródłem.", opis: "Nexus przegląda strony i prace naukowe, zapisuje materiał w bazie wiedzy i oddaje raport z przypisami." },
  { rodzaj: "praca", ikona: "edit", tytul: "Pismo do ubezpieczyciela.", opis: "Dołączasz dokumenty sprawy i mówisz, o co chodzi. Wracasz z gotowym pismem w DOCX i PDF." },
  { rodzaj: "praca", ikona: "device-desktop", tytul: "Sięga do Twojego komputera.", opis: "Znajdzie plik na dysku, sprawdzi stan sprzętu, zrobi zrzut okna. Połączenie włączasz sam, a polecenie, które coś zmienia, czeka na Twoją zgodę." },
  { rodzaj: "zycie", ikona: "file-video", tytul: "Filmik ze zdjęć z wakacji.", opis: "Wskazujesz zdjęcia i klipy, Nexus składa z nich film z napisami i podkładem — na telefon i na ekran." },
  { rodzaj: "zycie", ikona: "background-remove", tytul: "Tło wycięte, obiekt starty z kadru.", opis: "Wytnij tło, wstaw nowe, usuń z kadru to, co przeszkadza. Mówisz, co ma zniknąć — resztę robi Nexus." },
  { rodzaj: "zycie", ikona: "globe", tytul: "Instrukcja po niemiecku. Czytasz po polsku.", opis: "Tłumaczenie DOCX, PPTX i PDF z zachowaniem układu — tabele, podpisy i numeracja zostają na swoim miejscu." },
  { rodzaj: "zycie", ikona: "link", tytul: "Strona dla klubu. Adres jeszcze tego dnia.", opis: "Opisujesz, co ma być na stronie, i oglądasz ją na żywo. Publikujesz sam, a strona staje pod adresem Nexusa." },
];

/** „Czym to się różni od czatu z AI”. */
export const ROZNICE = [
  { ikona: "file-pdf", tytul: "Kończy gotowym plikiem", opis: `Zamiast opisu „jak to zrobić” dostajesz PDF, DOCX, XLSX, archiwum ZIP albo poprawione zdjęcie. Pracę wykonuje agent ${LICZBA_PROGRAMOW} programami serwera.` },
  { ikona: "knowledge", tytul: "Pamięta Twoje pliki", opis: "Dokumenty, nagrania i notatki zostają w Twojej przestrzeni i są przeszukiwane po znaczeniu. Nie wklejasz tej samej umowy po raz trzeci." },
  { ikona: "list-checks", tytul: "Widzisz każdy krok", opis: "Karta pracy pokazuje nazwę narzędzia i czas kroku. Zadanie zatrzymasz w każdej chwili — na komputerze klawiszem Esc." },
  { ikona: "home", tytul: "Jedno okno zamiast sześciu", opis: "Rozmowa, poczta, kalendarz, chmura osobista, dokumenty i badania stoją obok siebie, pod jednym logowaniem." },
];

export const PRYWATNOSC_WSTEP = `Każde konto dostaje własną przestrzeń w chmurze Nexusa — ${przestrzenPlanow()}. Leżą w niej Twoje pliki, historia rozmów, baza wiedzy i wyniki pracy. Widzisz je tylko Ty: konta nie zaglądają do siebie nawzajem. Poza tę przestrzeń wychodzi wyłącznie to, czego wymaga bieżące zadanie.`;

export const GWARANCJE = [
  { ikona: "folder", tytul: "Twoja przestrzeń, tylko Twoja", opis: "Tylko Ty widzisz swoje pliki, wyniki i historię rozmów. Usuniesz je w dowolnej chwili, pojedynczo albo razem z kontem." },
  { ikona: "cpu", tytul: "Serwer stoi w Polsce", opis: "Rozpoznawanie tekstu, poprawę zdjęć, transkrypcję i wyszukiwanie po znaczeniu liczy sama usługa. Do silnika prowadzącego rozmowę idzie treść polecenia i te fragmenty plików, których wymaga zadanie." },
  { ikona: "shield", tytul: "Zamknięty zestaw uprawnień", opis: "Agent sięga wyłącznie po narzędzia Nexusa i programy serwera uruchamiane w odizolowanej piaskownicy. Do cudzych kont nie ma wstępu, a do sieci wychodzi wtedy, gdy poprosisz o zbadanie tematu." },
  { ikona: "lock", tytul: "Bezpieczne logowanie", opis: "Hasło chronione algorytmem Argon2, sesja w bezpiecznym ciasteczku, połączenie wyłącznie przez HTTPS." },
];

export const LICZBY = [
  { wartosc: LICZBA_PROGRAMOW, jednostka: "", podpis: "programów serwera do pracy agenta" },
  { wartosc: 2, jednostka: "GB", podpis: "największy plik" },
  { wartosc: 6, jednostka: "h", podpis: "najdłuższe zadanie badawcze" },
  { wartosc: 15, jednostka: "", podpis: "modułów w aplikacji" },
];

export const ZASADY = [
  { ikona: "stop", tytul: "Zatrzymasz w każdej chwili", opis: "Przycisk zatrzymania, na komputerze klawisz Esc, kończy całe zadanie. Pliki przesłane do rozmowy zostają." },
  { ikona: "file-archive", tytul: "Wyniki w otwartych formatach", opis: "PDF, DOCX, TXT, XLSX i archiwum ZIP — otwierasz je, czym chcesz, i pobierasz w każdej chwili." },
  { ikona: "eye", tytul: "Wejście bez rejestracji", opis: "Pod /wyprobuj otwiera się ta sama aplikacja na koncie próbnym: bez konta, bez karty, z mniejszym przydziałem." },
];

export const TECHNOLOGIE = [
  "Własna przestrzeń konta", "Połączenie HTTPS", "Hasło chronione Argon2", "OCR z językiem polskim",
  "Chmura osobista", "Wyszukiwanie po znaczeniu", "Napisy SRT i VTT", "Eksport PDF, DOCX, XLSX",
];

/** Kroki instalacji okna aplikacji z przeglądarki (instalacja PWA należy do aplikacji, nie do witryny). */
export function instalacja() {
  const host = hostAplikacji();
  return [
    { id: "win", etykieta: "Windows", kroki: [`Otwórz <b>${host}</b> w Edge albo Chrome i zaloguj się.`, "Kliknij ikonę instalacji w pasku adresu albo <b>„Zainstaluj aplikację”</b> w menu przeglądarki.", "Nexus otworzy się we własnym oknie i trafi do menu Start."] },
    { id: "and", etykieta: "Android", kroki: [`Otwórz <b>${host}</b> w Chrome i zaloguj się.`, "Stuknij menu przeglądarki i wybierz <b>„Zainstaluj aplikację”</b>.", "Potwierdź — ikona pojawi się na ekranie głównym."] },
    { id: "ios", etykieta: "iPhone i iPad", kroki: [`Otwórz <b>${host}</b> w Safari i zaloguj się.`, "Stuknij <b>Udostępnij</b>.", "Wybierz <b>„Do ekranu początkowego”</b>, potem <b>„Dodaj”</b>."] },
  ];
}

const osobisty = planZProba();
const pro = plan("pro");
const grupa = plan("grupa");

/** Pytania i odpowiedzi — także dane strukturalne FAQPage strony produktu. */
export const PYTANIA = [
  { pytanie: "Gdzie trzymacie moje pliki?", odpowiedz: `W Twojej przestrzeni w chmurze Nexusa. Ile miejsca, rozstrzyga plan: ${przestrzenZProba()}. Trafiają tam przesłane pliki, wyniki pracy, historia rozmów i indeks wiedzy. Przestrzeń jest przypisana do Twojego konta: nikt inny, kto korzysta z Nexusa, nie zobaczy jej zawartości.` },
  { pytanie: "Czy muszę coś instalować?", odpowiedz: "Nie. Jest jedna instalacja i trwa kilka sekund: dodajesz Nexusa z przeglądarki, a on otwiera się we własnym oknie z ikoną na pulpicie i ekranie głównym. Nie ma drugiej wersji do pobrania ani sklepu z aplikacjami — możesz też pracować w zwykłej karcie przeglądarki." },
  { pytanie: "Ile kosztuje Danaco Nexus?", odpowiedz: `Ceny planów: ${cenyPlanow()}. Plan ${osobisty.nazwa} zaczyna się od okresu próbnego. ${okresProbny(osobisty)}. Kartę podajesz przy zakupie, a rezygnację składasz w dowolnym dniu okresu próbnego. ${przedluzenie()}.` },
  { pytanie: "Od czego zacząć?", odpowiedz: "Od jednego własnego zadania. Wejdź na /wyprobuj, wgraj skan albo nagranie i napisz jednym zdaniem, co ma z niego powstać. Plik odbierzesz w tej samej rozmowie. Gdy wynik Cię przekona, załóż konto — wtedy rozmowy i pliki zostaną przy Tobie." },
  { pytanie: "Czy moje dane wychodzą poza Nexusa?", odpowiedz: "Tylko w zakresie potrzebnym do zadania: treść Twojej wiadomości oraz fragmenty i podglądy plików, które agent musi przeczytać. Pliki w całości, historia rozmów i indeks wiedzy zostają w Twojej przestrzeni. Pełny wykaz dostawców, którym powierzamy przetwarzanie, znajdziesz w polityce prywatności." },
  { pytanie: "Czy to działa jak zwykła aplikacja?", odpowiedz: "Tak. Nexus otwiera się we własnym oknie, bez paska adresu, ma ikonę na pulpicie lub ekranie głównym i widać go w przełączniku aplikacji. Nowe wersje instalują się same — po aktualizacji zobaczysz krótki komunikat. Na Androidzie możesz też udostępniać do Nexusa pliki z innych aplikacji." },
  { pytanie: "Na jakich urządzeniach działa Nexus?", odpowiedz: "Na telefonach z Androidem (Chrome, Edge, Samsung Internet), na iPhonie i iPadzie (Safari) oraz na komputerach z Windows (Edge, Chrome). Na innych komputerach działa w każdej nowoczesnej przeglądarce." },
  { pytanie: "Co Nexus liczy u siebie?", odpowiedz: "Rozpoznawanie tekstu ze skanów, powiększanie zdjęć, transkrypcję nagrań i wyszukiwanie po znaczeniu liczy sama usługa, na serwerze Danaco. Rozumowanie i plan zadania prowadzi silnik Nexusa: idzie do niego treść polecenia i te fragmenty plików, których zadanie wymaga. Niczego nie wybierasz — przy przeciążeniu Nexus sam przechodzi na silnik zapasowy." },
  { pytanie: "Czy OCR dobrze radzi sobie z polskim tekstem?", odpowiedz: "Tak, OCR pracuje ze słownikiem języka polskiego. Przed rozpoznaniem Nexus prostuje strony, usuwa szum i rozjaśnia obraz. Wynik wygląda jak oryginał, ale da się w nim szukać: PDF albo tekst w DOCX i TXT. Druk rozpoznaje się wyraźnie lepiej niż pismo odręczne." },
  { pytanie: "Jakie są limity plików i zadań?", odpowiedz: `Jeden plik może mieć do 2 GB — niezależnie od planu. Przestrzeń całego konta zależy już od planu: ${przestrzenPlanow()}. Zwykłe zadanie trwa najwyżej 2 godziny, a raport badawczy — do 6 godzin.` },
  { pytanie: "Czym jest zakres pracy?", odpowiedz: `To ilość pracy Nexusa, którą plan obejmuje w każdym miesiącu. Każde zadanie zmniejsza pozostały zakres według tego, ile pracy wymagało, a wykorzystanie pokazuje aplikacja — paskiem, bez liczb do przeliczania. Plan ${pro.nazwa} ma ${krotnoscZakresu(pro)} większy zakres niż plan ${osobisty.nazwa}, a w planie ${grupa.nazwa} zakres jest wspólny dla całej grupy. ${przedluzenie()}.` },
  { pytanie: "Czym jest chmura osobista?", odpowiedz: "To Twój dysk w Nexusie: przechowuje pliki i wyniki pracy, a asystent pobiera z niego pliki i zapisuje w nim wyniki. W planach Pro i Grupa dostajesz też własne konto pod adresem cloud.danaco-nexus.pl — z synchronizacją z komputerem i telefonem i udostępnianiem. Logujesz się raz: sesja Nexusa otwiera też chmurę." },
  { pytanie: "Jak Nexus chroni dostęp do moich danych?", odpowiedz: "Hasło chroni algorytm Argon2, a sesja żyje w ciasteczku, do którego skrypty stron nie mają dostępu. Każda zmiana na koncie wymaga dodatkowego potwierdzenia z aplikacji, więc obca strona nie podszyje się pod Twoją sesję. Rozmowy i pliki należą do jednego konta, a agent pracuje tylko w jego granicach." },
  { pytanie: "Czy mogę wyeksportować swoje dane?", odpowiedz: "Tak. Pliki i wyniki pobierzesz w każdej chwili, pojedynczo albo jako archiwum ZIP. Katalogi chmury synchronizujesz na dysk komputera. Wyniki powstają w standardowych formatach (PDF, DOCX, TXT, XLSX), więc nic nie jest zamknięte w Nexusie." },
  { pytanie: "Czy mogę przerwać zadanie w trakcie?", odpowiedz: "Tak. Przycisk zatrzymania (na komputerze także klawisz Esc) kończy całe zadanie wraz ze wszystkimi uruchomionymi narzędziami. Pliki przesłane do rozmowy zostają." },
  { pytanie: "Czy mogę zobaczyć Nexusa bez zakładania konta?", odpowiedz: "Tak. Pod adresem /wyprobuj otwiera się ta sama aplikacja, z której korzystają klienci: rozmowa, pliki i narzędzia. Konto próbne zakłada się w tle — bez rejestracji, bez podawania adresu poczty i bez karty. Ma mniejszy przydział i po dwóch dniach znika razem z rozmowami i plikami, więc to, co chcesz zachować, pobierz wcześniej." },
  { pytanie: "Czy Nexus obsłuży moją pocztę i kalendarz?", odpowiedz: "Tak. Podłączasz konta IMAP i SMTP — także kilka naraz, z własnymi podpisami. Nexus czyta skrzynkę, wyszukuje w niej sprawy i przygotowuje odpowiedzi, ale wiadomość trafia do „Oczekujących”: wysyłasz ją Ty, przyciskiem. Kalendarz działa przez CalDAV chmury osobistej — w planach Pro i Grupa terminy widać też w telefonie." },
  { pytanie: "Czy Nexus szuka w internecie?", odpowiedz: "Wtedy, gdy o to poprosisz. Moduł Badania przegląda strony i prace naukowe, zapisuje źródła w bazie wiedzy i składa raport z przypisami. Podczas zwykłej rozmowy agent do sieci nie wychodzi." },
  { pytanie: "Czy Nexus działa bez internetu?", odpowiedz: "Okno otwiera się bez połączenia i pokazuje interfejs, ale wykonanie zadania wymaga połączenia z Nexusem." },
];
