// Projekt dokumentów prawnych w wersji 1.4 — DO AKCEPTACJI (prawnik i właściciel), NIEOPUBLIKOWANY.
//
// Żadna strona portalu go nie importuje: /portal/regulamin, /portal/prywatnosc i /portal/cookies
// pokazują wersję z `tresc-prawna.ts` (test `tresc-prawna-projekt.test.ts` pilnuje obu warunków).
// Projekt to lista zmian „stare → nowe” nakładanych na tekst wersji obowiązującej, więc czyta się
// go jak korektę: przy każdej zmianie stoi zadanie planu napraw i powód, a decyzje, na które czeka
// każda z nich, zbiera docs/zgodnosc/PROJEKT-1.4.md. Zmiana, której „stare” nie występuje w tekście
// dokładnie raz, zatrzymuje budowę projektu — tak wychodzi rozjazd z wersją obowiązującą.
//
// Publikacja po akceptacji według docs/zgodnosc/TRYB-ZMIAN.md: zapowiedź `nexus-cli zmiana-dokumentow`
// co najmniej 14 dni wcześniej (regulamin § 14), w dniu wejścia w życie archiwum wersji 1.3, nowe
// brzmienie rozdziałów w `tresc-prawna.ts` (plik bez importów — witryna wczytuje go w izolacji),
// `WERSJE` zmienionych dokumentów = "1.4" z datą wejścia w życie, `node tools/dokumenty/wersje.mjs`
// dla serwera, eksport do witryny.

import { ADMINISTRATOR, COOKIES, POLITYKA_PRYWATNOSCI, REGULAMIN, type DokumentPrawny } from "./tresc-prawna";

export const WERSJA_PROJEKTU = "1.4";
/** Data wejścia w życie ustala właściciel po opinii prawnika — co najmniej 14 dni od zapowiedzi. */
export const OBOWIAZUJE_OD_PROJEKTU = "do ustalenia";

export type KodDokumentu = "regulamin" | "prywatnosc" | "cookies";

export interface ZmianaProjektu {
  dokument: KodDokumentu;
  /** Identyfikator rozdziału (kotwica) w wersji obowiązującej. */
  sekcja: string;
  /** Zadanie planu napraw, z którego wynika zmiana. */
  zadanie: string;
  powod: string;
  /** Fragment wersji obowiązującej — musi wystąpić w rozdziale dokładnie raz. */
  stare: string;
  nowe: string;
}

const OBOWIAZUJACE: Record<KodDokumentu, DokumentPrawny> = {
  regulamin: REGULAMIN,
  prywatnosc: POLITYKA_PRYWATNOSCI,
  cookies: COOKIES,
};

export const ZMIANY: ZmianaProjektu[] = [
  // --- Z37: akceptacja regulaminu, kasa, okres rozliczeniowy -----------------------------------
  {
    dokument: "regulamin",
    sekcja: "konto",
    zadanie: "Z37",
    powod:
      "Rejestracja wymaga zaznaczenia akceptacji regulaminu (pole w formularzu, zapis wersji w rejestrze zgód).",
    stare: "1. Umowa o prowadzenie Konta zostaje zawarta z chwilą poprawnej rejestracji.",
    nowe:
      "1. Rejestracja wymaga akceptacji regulaminu. Umowa o prowadzenie Konta zostaje zawarta z chwilą poprawnej rejestracji; Usługodawca zapisuje wersję zaakceptowanego regulaminu i datę akceptacji.",
  },
  {
    dokument: "regulamin",
    sekcja: "plany",
    zadanie: "Z37",
    powod:
      "Kasa Stripe zbiera akceptację regulaminu przed zapłatą (consent_collection) — wymaga wdrożenia w torze płatności i ustawienia adresu regulaminu w panelu Stripe (D17).",
    stare: "4. Ceny i limity planów rozstrzyga serwer. Cena widoczna w kasie płatności jest ceną wiążącą.",
    nowe:
      "4. Ceny i limity planów rozstrzyga serwer. Cena widoczna w kasie płatności jest ceną wiążącą. Przed zapłatą Użytkownik akceptuje w kasie płatności regulamin w wersji obowiązującej w dniu zakupu.",
  },
  {
    dokument: "regulamin",
    sekcja: "plany",
    zadanie: "Z37",
    powod: "Planu rocznego nie ma w sprzedaży (cena_rok_gr = 0, do_kupienia.rok = false) — tylko okres miesięczny do czasu S54.",
    stare: "6. Subskrypcję rozlicza się w okresie miesięcznym albo rocznym, z góry, w złotych, i odnawia automatycznie na kolejny okres.",
    nowe: "6. Subskrypcję rozlicza się w okresie miesięcznym, z góry, w złotych, i odnawia automatycznie na kolejny okres.",
  },
  {
    dokument: "regulamin",
    sekcja: "koncowe",
    zadanie: "Z37",
    powod: "Numer i data nowej wersji.",
    stare: `Regulamin obowiązuje od ${REGULAMIN.obowiazujeOd}, wersja ${REGULAMIN.wersja}.`,
    nowe: `Regulamin obowiązuje od ${OBOWIAZUJE_OD_PROJEKTU}, wersja ${WERSJA_PROJEKTU}.`,
  },
  {
    dokument: "prywatnosc",
    sekcja: "kategorie",
    zadanie: "Z37",
    powod: "Nowa tabela portal_zgody (rejestr zgód) — kategoria danych musi mieć odpowiednik w polityce.",
    stare:
      "| Konto klienta portalu | adres poczty, hasło wyłącznie jako skrót Argon2, imię lub nazwa, nazwa firmy, wybrany plan, daty założenia, zmiany i ostatniego logowania | formularz rejestracji i profil |",
    nowe:
      "| Konto klienta portalu | adres poczty, hasło wyłącznie jako skrót Argon2, imię lub nazwa, nazwa firmy, wybrany plan, daty założenia, zmiany i ostatniego logowania | formularz rejestracji i profil |\n| Akceptacja regulaminu | wersja zaakceptowanego regulaminu i polityki prywatności, brzmienie zaznaczonego pola, data akceptacji | formularz rejestracji, a przy zakupie planu — kasa płatności |",
  },
  {
    dokument: "prywatnosc",
    sekcja: "podstawy",
    zadanie: "Z37",
    powod: "Cel i podstawa zapisu akceptacji regulaminu.",
    stare:
      "| Potwierdzenie, że adres poczty należy do Ciebie | adres poczty, skrót tokenu jednorazowego, daty | art. 6 ust. 1 lit. b RODO — wykonanie umowy |",
    nowe:
      "| Potwierdzenie, że adres poczty należy do Ciebie | adres poczty, skrót tokenu jednorazowego, daty | art. 6 ust. 1 lit. b RODO — wykonanie umowy |\n| Wykazanie, na jakich warunkach zawarto umowę | wersja zaakceptowanego regulaminu i polityki, brzmienie pola, data akceptacji | art. 6 ust. 1 lit. b RODO — zawarcie umowy oraz art. 6 ust. 1 lit. f RODO — prawnie uzasadniony interes w obronie przed roszczeniami |",
  },
  {
    dokument: "prywatnosc",
    sekcja: "okresy",
    zadanie: "Z37",
    powod: "Okres przechowywania zapisu akceptacji — dziś usuwany razem z kontem (konta.usun_konto).",
    stare:
      "| Token potwierdzenia adresu poczty | do użycia albo do wygaśnięcia (24 godziny) |",
    nowe:
      "| Token potwierdzenia adresu poczty | do użycia albo do wygaśnięcia (24 godziny) |\n| Zapis akceptacji regulaminu | do usunięcia konta; usunięcie konta kasuje także zapisy akceptacji |",
  },

  // --- S19: regulamin zgodny z ofertą i z kodem ------------------------------------------------------
  {
    dokument: "regulamin",
    sekcja: "postanowienia",
    zadanie: "S19",
    powod: "Podwójna kropka po skrócie „o.o.” kończącym zdanie (raport lejka 03, ustalenie 13 pkt 2).",
    stare: "Usługodawcą jest **Danaco Holding Group Sp. z o.o.**.",
    nowe: "Usługodawcą jest **Danaco Holding Group Sp. z o.o.**",
  },
  {
    dokument: "regulamin",
    sekcja: "postanowienia",
    zadanie: "S19",
    powod:
      "Doładowanie przyjmuje wyłącznie stałe kwoty (KWOTY_DOLADOWANIA_GR), a nie „kwotę wskazaną przez Użytkownika”. Jednostka wewnętrzna — wariant B decyzji S05 (przy wariancie A zdanie o jednostce się zmienia).",
    stare: "Po wyczerpaniu zakresu dostęp przedłuża się kwotą wskazaną przez Użytkownika.",
    nowe: "Po wyczerpaniu zakresu dostęp przedłuża się jedną z kwot podanych w Aplikacji (rozdział 5 pkt 12).",
  },
  {
    dokument: "regulamin",
    sekcja: "uslugi",
    zadanie: "S19",
    powod:
      "Kodu przenoszącego pracę z Konta próbnego nie ma (stan do S32); „kredyty” poza jedną jednostką regulaminu; akceptacja regulaminu także przy wejściu bez rejestracji (Z37 — wymaga wpięcia w torze kont próbnych).",
    stare:
      "4. **Wejście bez rejestracji** — pod adresem `/wyprobuj` Usługodawca zakłada Konto próbne i udostępnia na nim Aplikację Nexus w pełnym zakresie funkcji, z przydziałem kredytów i przestrzeni okresu próbnego oraz terminem ważności. Po jego upływie Konto próbne wraz z rozmowami i plikami jest kasowane. Założenie Konta klienta przenosi pracę na konto stałe.",
    nowe:
      "4. **Wejście bez rejestracji** — pod adresem `/wyprobuj`, po akceptacji regulaminu, Usługodawca zakłada Konto próbne i udostępnia na nim Aplikację Nexus w pełnym zakresie funkcji, z zakresem pracy i przestrzenią okresu próbnego oraz terminem ważności 2 dni. Po jego upływie Konto próbne wraz z rozmowami i plikami jest kasowane. Założenie Konta klienta nie przenosi pracy z Konta próbnego — pliki, które Użytkownik chce zachować, powinien wcześniej pobrać.",
  },
  {
    dokument: "regulamin",
    sekcja: "plany",
    zadanie: "S19",
    powod:
      "Fakturę wystawia sprzedawca, a Stripe ją przygotowuje i udostępnia; faktury dla nabywców z NIP i KSeF — według decyzji S06 (z księgowością).",
    stare: "7. Faktury wystawia Stripe. Wykaz faktur i odsyłacze do dokumentów są dostępne w panelu klienta.",
    nowe:
      "7. Faktury wystawia Usługodawca za pośrednictwem Stripe. Wykaz faktur i odsyłacze do dokumentów są dostępne w panelu klienta.",
  },
  {
    dokument: "regulamin",
    sekcja: "plany",
    zadanie: "S19",
    powod: "Pięć stałych kwot doładowania (20–200 zł) zamiast kwoty wskazanej przez Użytkownika z minimum.",
    stare:
      "12. Zakres można przedłużyć poza subskrypcją, wskazując kwotę (nie mniejszą niż kwota minimalna podana w Aplikacji).",
    nowe:
      "12. Zakres można przedłużyć poza subskrypcją jedną z kwot podanych w Aplikacji (obecnie 20, 50, 100, 150 albo 200 zł).",
  },

  // --- S19: polityka — jedna jednostka, konto próbne -------------------------------------------------
  {
    dokument: "prywatnosc",
    sekcja: "kategorie",
    zadanie: "S19",
    powod: "Jedno znaczenie jednostki: kredyty to wewnętrzna jednostka rozliczania zakresu pracy (S05, wariant B).",
    stare: "| Kredyty konta | saldo kredytów,",
    nowe: "| Kredyty konta (wewnętrzna jednostka rozliczania zakresu pracy) | saldo kredytów,",
  },
  {
    dokument: "prywatnosc",
    sekcja: "podstawy",
    zadanie: "S19",
    powod: "Aplikacja nie pokazuje, za co kredyty zeszły (pasek wykorzystania bez liczb) — polityka nie może tego obiecywać (przy wariancie A decyzji S05 obietnica wraca razem z funkcją).",
    stare:
      "| Rozliczenie kredytów: przydział z planu, dopisanie doładowania, naliczenie za wykonane zadanie i pokazanie Ci, za co kredyty zeszły | saldo kredytów i księga ich zmian |",
    nowe:
      "| Rozliczenie zakresu pracy: przydział z planu, dopisanie doładowania i naliczenie za wykonane zadanie | saldo kredytów i księga ich zmian |",
  },
  {
    dokument: "prywatnosc",
    sekcja: "bezpieczenstwo",
    zadanie: "S19",
    powod: "„Mniejszy przydział” — sprzeczne opisy konta próbnego (raport lejka 03, tabela 4.5 poz. 19); termin 2 dni jak w rozdz. 8.",
    stare: "ma własną przestrzeń jak każde inne konto, mniejszy przydział i termin ważności;",
    nowe: "ma własną przestrzeń jak każde inne konto, własny, ograniczony zakres pracy i termin ważności 2 dni;",
  },

  // --- Z38: kategorie, których polityka dotąd nie wymieniała --------------------------------------
  {
    dokument: "prywatnosc",
    sekcja: "kategorie",
    zadanie: "Z38",
    powod:
      "Dziennik dostępu serwera WWW (Caddy) jest kategorią danych: adres IP i nagłówki przy każdym żądaniu; nagłówki z ciasteczkami Caddy zaciera (log_credentials wyłączone).",
    stare:
      "| Sesja i logowanie | skrót tokenu sesji, adres IP, nagłówek przeglądarki (User-Agent), daty założenia, ostatniej aktywności i wygaśnięcia | zapisywane automatycznie przy logowaniu |",
    nowe:
      "| Sesja i logowanie | skrót tokenu sesji, adres IP, nagłówek przeglądarki (User-Agent), daty założenia, ostatniej aktywności i wygaśnięcia | zapisywane automatycznie przy logowaniu |\n| Dziennik dostępu serwera WWW | adres IP, data i czas, metoda i adres żądania, kod odpowiedzi, nagłówki przeglądarki (w tym User-Agent i adres strony odsyłającej) — bez treści ciasteczek | zapisywany automatycznie przy każdym wejściu na strony i do aplikacji |",
  },
  {
    dokument: "prywatnosc",
    sekcja: "kategorie",
    zadanie: "Z38",
    powod:
      "Agent uruchamia na serwerze programy przetwarzające twarze (poprawa zdjęć twarzy, podmiana twarzy, animacja portretu, synchronizacja ust) — wizerunek jako kategoria danych (D18: czy zostaje dostępny klientom).",
    stare:
      "| Pliki | nazwa, typ, rozmiar, suma kontrolna SHA-256, ścieżka w magazynie na serwerze oraz sama treść pliku | pliki przesłane przez Ciebie i wytworzone przez narzędzia |",
    nowe:
      "| Pliki | nazwa, typ, rozmiar, suma kontrolna SHA-256, ścieżka w magazynie na serwerze oraz sama treść pliku | pliki przesłane przez Ciebie i wytworzone przez narzędzia |\n| Wizerunek na zdjęciach i nagraniach | twarze osób widocznych na zdjęciach i nagraniach, które przekażesz, gdy zlecisz zadanie ich dotyczące — na przykład poprawę zdjęcia twarzy, podmianę twarzy, animację portretu albo dopasowanie ruchu ust do nagrania głosu; wynik zapisujemy jako plik w Twojej przestrzeni | Twoje polecenie dla agenta |",
  },
  {
    dokument: "prywatnosc",
    sekcja: "kategorie",
    zadanie: "Z38",
    powod:
      "Dodatek do przeglądarki czyta treść strony, a aplikacja na Androida — wątki SMS i zawartość ekranu (CZ-16, CZ-17 rejestru); teksty z docs/zgodnosc/README.md rozdz. 6.3–6.3b.",
    stare:
      "| Klucze urządzeń | nazwa i rodzaj urządzenia, skrót klucza, data ostatniego użycia | włączenie połączenia z komputerem albo dodatku do przeglądarki |",
    nowe:
      "| Klucze urządzeń | nazwa i rodzaj urządzenia, skrót klucza, data ostatniego użycia | włączenie połączenia z komputerem albo dodatku do przeglądarki |\n| Praca z dodatkiem do przeglądarki | tytuł i adres strony otwartej w przeglądarce oraz jej treść (zaznaczenie, artykuł albo cała strona, do 24 000 znaków); przy włączonym ustawieniu także zrzut widocznej karty | Twoje polecenie w dodatku: otwarcie panelu albo pozycja z menu kontekstowego |\n| Treść wiadomości SMS (tylko aplikacja na Androida) | numer nadawcy, treść, data i kierunek wiadomości z wątku, który wybierzesz | funkcja „Szkice odpowiedzi na SMS”, włączana w ustawieniach aplikacji razem z uprawnieniem do czytania wiadomości |\n| Zawartość ekranu telefonu (tylko aplikacja na Androida) | zrzut ekranu albo tekst widoczny w aplikacji pod panelem Nexusa, tytuł okna | naciśnięcie przycisku „ekran” w panelu Nexusa |",
  },
  {
    dokument: "prywatnosc",
    sekcja: "kategorie",
    zadanie: "Z38",
    powod: "Tabela grupy_zaproszenia trzyma adres e-mail osoby zapraszanej, także bez konta (dane osoby trzeciej).",
    stare:
      "| Pokaz bez konta | sesja gościa, adres IP, pliki wgrane na pokaz i treść wiadomości do agenta | wejście na stronę pokazu |",
    nowe:
      "| Zaproszenia do grupy | adres poczty osoby zapraszanej, skrót tokenu zaproszenia, kto zaprosił, data wygaśnięcia i przyjęcia | zaproszenie wysłane przez założyciela grupy — także do osoby, która nie ma jeszcze konta |\n| Pokaz bez konta | sesja gościa, adres IP, pliki wgrane na pokaz i treść wiadomości do agenta | wejście na stronę pokazu |",
  },
  {
    dokument: "prywatnosc",
    sekcja: "kategorie",
    zadanie: "Z38",
    powod:
      "Akapity z docs/zgodnosc/README.md rozdz. 6.2–6.3c: jak działają funkcje z nowych wierszy i kto odpowiada za dane osób trzecich (rozstrzygnięcie właściciela z 21.09.2026). Opis wizerunku zamiast find_faces, którego już nie ma (be41518).",
    stare:
      "Numerów kart płatniczych nie przyjmujemy i nie przechowujemy — dane karty podajesz bezpośrednio na stronie Stripe.",
    nowe: `Numerów kart płatniczych nie przyjmujemy i nie przechowujemy — dane karty podajesz bezpośrednio na stronie Stripe.

**Wizerunek.** Gdy zlecisz zadanie na zdjęciach albo nagraniach z ludźmi, agent uruchamia na serwerze Danaco programy, które odnajdują twarz na obrazie i ją przetwarzają. Część z nich wyznacza przy tym liczbowe cechy twarzy — to dane biometryczne w rozumieniu art. 4 pkt 14 RODO — bo bez nich nie da się wskazać, której twarzy dotyczy zadanie. Nie porównujemy ich z żadną bazą poza plikami, które przekażesz. Wynik trafia do Twojej przestrzeni jako plik i usuwasz go tak jak każdy inny.

**Dodatek do przeglądarki (rozszerzenie).** Dodatek nie czyta stron w tle. Treść odczytuje dopiero wtedy, gdy sam o to poprosisz — otwierając jego panel albo wybierając pozycję z menu po zaznaczeniu tekstu — i tylko z karty, w której to robisz. Odczytana treść trafia tą samą drogą co wiadomość napisana w oknie: do Twojej rozmowy i do modelu, który ją prowadzi. Na których stronach dodatek może działać, wybierasz w jego opcjach, a zrzut widocznej karty dołącza tylko wtedy, gdy włączysz to ustawienie — domyślnie jest wyłączone.

**SMS-y.** Jeżeli w aplikacji na Androida włączysz funkcję „Szkice odpowiedzi na SMS” i nadasz jej uprawnienie do czytania wiadomości, przy każdym użyciu wybierasz jeden wątek — i dopiero wtedy jego treść trafia na nasz serwer jako nowa rozmowa, na tych samych zasadach co wszystko, co piszesz Nexusowi. Aplikacja nie czyta wiadomości w tle i nie wysyła niczego bez Twojego wyboru. W wątku są też słowa drugiej strony — wysyłasz wtedy również cudzą wiadomość.

**Zawartość ekranu.** Panel Nexusa można otworzyć nad inną aplikacją. Po naciśnięciu w nim przycisku „ekran” wysyłasz zrzut tego, co widać, albo tekst z tej aplikacji — po to, żeby asystent mógł się do tego odnieść. Za każdym razem system prosi o zgodę, a poza tą chwilą aplikacja nie patrzy na ekran i nic z niego nie zbiera. Na zrzucie znajdzie się wszystko, co w tej chwili widać — także cudze wiadomości i dane.

**Zaproszenia do grupy.** Adres poczty osoby, którą zapraszasz do grupy, przetwarzamy po to, żeby doręczyć jej zaproszenie i powiązać jego przyjęcie z właściwą grupą. Zaproszenie jest ważne 14 dni.

**Dane innych osób w tym, co przekazujesz.** Na zdjęciach, stronach, w wątkach SMS i na zrzutach ekranu bywają dane osób, które nie korzystają z Nexusa. Wobec tych danych administratorem jesteś Ty — to Ty decydujesz, co przekazujesz agentowi — a ${ADMINISTRATOR.nazwa} przetwarza je w Twoim imieniu, wyłącznie po to, żeby wykonać zlecone zadanie. Jeżeli korzystasz z tych funkcji w sprawach zawodowych, potrzebujesz podstawy prawnej wobec tych osób.`,
  },

  // --- Z38: odbiorcy, przekazanie poza EOG i okresy przechowywania -----------------------------------
  {
    dokument: "prywatnosc",
    sekcja: "odbiorcy",
    zadanie: "Z38",
    powod:
      "Moduł Badania i praca z siecią łączą się z serwera z wyszukiwarką i serwisami naukowymi (backend/nexus/research: DuckDuckGo, Semantic Scholar, OpenAlex, Crossref, arXiv) — odbiorcy nazwani wprost.",
    stare: "| Serwisy wskazane w zadaniu | odbiorca | zapytanie wyszukiwania i adres strony | gdy zlecisz zadanie badawcze |",
    nowe:
      "| Wyszukiwarka DuckDuckGo i serwisy naukowe Semantic Scholar, OpenAlex, Crossref i arXiv | odbiorca | treść zapytania wyszukiwania — łączy się serwer Danaco, więc serwisy nie dostają Twojego adresu IP | gdy zlecisz wyszukiwanie albo badanie w module Badania |\n| Strony internetowe otwierane przez agenta | odbiorca | żądanie strony wysłane z serwera Danaco, a gdy o to poprosisz — treść wpisywana w pola formularza | gdy zlecisz pracę ze stroną w sieci |",
  },
  {
    dokument: "prywatnosc",
    sekcja: "poza-eog",
    zadanie: "Z38",
    powod:
      "Umów powierzenia z dostawcami nie ma jeszcze w dokumentacji (Z39) — do ich zawarcia polityka mówi tyle, ile da się wykazać. Brzmienie do opinii prawnika.",
    stare:
      "Takie przekazanie odbywa się wyłącznie na podstawie instrumentu przewidzianego w rozdziale V RODO wskazanego w umowie zawartej z danym dostawcą — decyzji o odpowiednim stopniu ochrony albo standardowych klauzul umownych.",
    nowe:
      "Przekazanie opiera się na instrumentach przewidzianych w rozdziale V RODO, które dostawcy stosują w swoich warunkach przetwarzania danych — decyzji Komisji Europejskiej o odpowiednim stopniu ochrony albo standardowych klauzulach umownych. Wykaz instrumentów zastosowanych przez poszczególnych dostawców uzupełnimy w tym rozdziale po zawarciu z nimi umów powierzenia.",
  },
  {
    dokument: "prywatnosc",
    sekcja: "okresy",
    zadanie: "Z38",
    powod:
      "Okres dziennika dostępu równy roll_keep_for bramy (720h = 30 dni, deploy/caddy/danaco-nexus.caddy i /etc/caddy/witryny/danaco-nexus.caddy, D7 planu SEO); okres zaproszeń według kodu (14 dni, usuwane z grupą).",
    stare: "| Sesja aplikacji | do wygaśnięcia (domyślnie 30 dni) albo do wylogowania |",
    nowe:
      "| Sesja aplikacji | do wygaśnięcia (domyślnie 30 dni) albo do wylogowania |\n| Dziennik dostępu serwera WWW | 30 dni; potem plik dziennika jest usuwany |\n| Zaproszenie do grupy | ważne 14 dni; zapis zaproszenia — przyjętego albo nie — usuwamy razem z grupą, przy jej rozwiązaniu albo usunięciu konta założyciela |",
  },
];

function zastosuj(kod: KodDokumentu): DokumentPrawny {
  const dokument = OBOWIAZUJACE[kod];
  const sekcje = dokument.sekcje.map((sekcja) => ({ ...sekcja }));
  for (const zmiana of ZMIANY.filter((pozycja) => pozycja.dokument === kod)) {
    const sekcja = sekcje.find((pozycja) => pozycja.id === zmiana.sekcja);
    if (!sekcja) throw new Error(`Projekt 1.4 (${zmiana.zadanie}): brak rozdziału „${zmiana.sekcja}” w dokumencie ${kod}.`);
    const wystapienia = sekcja.tresc.split(zmiana.stare).length - 1;
    if (wystapienia !== 1) {
      throw new Error(
        `Projekt 1.4 (${zmiana.zadanie}): fragment „${zmiana.stare.slice(0, 60)}…” występuje w rozdziale ` +
          `„${zmiana.sekcja}” ${wystapienia} razy zamiast raz — wersja obowiązująca się zmieniła.`,
      );
    }
    sekcja.tresc = sekcja.tresc.replace(zmiana.stare, () => zmiana.nowe);
  }
  return { ...dokument, wersja: WERSJA_PROJEKTU, obowiazujeOd: OBOWIAZUJE_OD_PROJEKTU, sekcje };
}

export const REGULAMIN_PROJEKT = zastosuj("regulamin");
export const POLITYKA_PRYWATNOSCI_PROJEKT = zastosuj("prywatnosc");
export const COOKIES_PROJEKT = zastosuj("cookies");
