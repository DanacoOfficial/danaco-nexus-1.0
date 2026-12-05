// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/content.ts
// Responsibility:   Implements content.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Treść stron stałych portalu (Oferta, Funkcje, Kontakt) i pytań na stronie cennika.
// Samych planów tu nie ma: cennik bierze je z serwera (`/api/payments/pricing`), bo cena,
// dostępność i zakres planu zmieniają się w katalogu płatności, a nie w tekście strony.
// Materiał redakcyjny trzymany osobno od układu – zmiana tekstu nie wymaga zmian w komponentach.

import { OPIS_DANYCH_POZA_SERWEREM } from "../data/description-data";

export interface PozycjaOferty {
  nazwa: string;
  opis: string;
  dla: string;
  zakres: string[];
}

export interface Funkcjonalnosc {
  nazwa: string;
  opis: string;
  grupa: string;
}


// Kolejność jak odbiorcy: najpierw pozycje dla osoby prowadzącej sprawy domowe
// i jednoosobową firmę, potem dla małego biura.
export const OFERTA: PozycjaOferty[] = [
  {
    nazwa: "Koniec z przekładaniem",
    opis: "Przestajesz być przenośnikiem między sześcioma programami. Plik, o którym mówisz, jest tym samym plikiem, który Nexus otwiera, poprawia i odsyła pocztą – bez pobierania, wgrywania i szukania go potem w folderze Pobrane.",
    dla: "Jedna osoba albo mały zespół",
    zakres: [
      "Rozmowy z historią i plikami",
      "Poczta i kalendarz na miejscu",
      "Chmura osobista pod jednym logowaniem",
      "Komputer, telefon, tablet",
    ],
  },
  {
    nazwa: "Znak i materiały",
    opis: "Nie wybierasz już między szablonem, który nie pasuje, a fakturą ze studia. Opisujesz, czym firma się zajmuje, i dostajesz znak w trzech postaciach – w tym plik wektorowy, który grafik przejmie, gdy zechcesz go zatrudnić.",
    dla: "Jednoosobowa firma bez grafika",
    zakres: [
      "Logo, plakat, ulotka, ikona",
      "PNG do sieci, SVG do edycji",
      "PDF gotowy do druku",
    ],
  },
  {
    nazwa: "Witryna firmy",
    opis: "Strona staje w dniu, w którym się na nią zdecydujesz. Opisujesz ją zdaniami, oglądasz szkic obok rozmowy i publikujesz własnym przyciskiem – poprawka po dwóch tygodniach też jest zdaniem, nie zleceniem.",
    dla: "Firma stawiająca stronę",
    zakres: [
      "Szkic strony na żywo",
      "Publikacja pod adresem Nexusa",
      "Wersje i powrót do poprzedniej",
    ],
  },
  {
    nazwa: "Spotkania i zdjęcia",
    opis: "Spotkanie kończy się wtedy, kiedy się kończy – nie wtedy, gdy ktoś je spisze. Z nagrania wraca notatka i lista zadań z terminami, a ze zdjęcia materiał, który można pokazać klientowi.",
    dla: "Marketing i szkolenia",
    zakres: [
      "Korekta, powiększanie, usuwanie tła",
      "Transkrypcja z czasem każdego słowa",
      "Napisy SRT i VTT",
    ],
  },
  {
    nazwa: "Dokumenty w obcym języku",
    opis: "Tłumaczenie przestaje oznaczać składanie dokumentu od nowa. Umowa wraca po angielsku z tą samą numeracją paragrafów, więc odwołanie „zgodnie z § 7” nadal wskazuje to, co wskazywało.",
    dla: "Praca z zagranicznym kontrahentem",
    zakres: [
      "Tabele i numeracja bez zmian",
      "Podpisy na swoim miejscu",
      "Ten sam format na wyjściu",
    ],
  },
  {
    nazwa: "Twój komputer",
    opis: "Przestajesz szukać pliku po katalogach. Po włączeniu połączenia Nexus znajdzie go na dysku i sprawdzi stan sprzętu; każdą zmianę na komputerze pokazuje w całości i czeka na Twój przycisk.",
    dla: "Praca bez informatyka",
    zakres: [
      "Szukanie plików na dysku",
      "Stan sprzętu i zrzut okna",
      "Połączenie włączasz samodzielnie",
    ],
  },
  {
    nazwa: "Stos skanów",
    opis: "Stos skanów przestaje być dniem przepisywania. Wrzucasz trzysta zdjęć faktur i dostajesz arkusz z datami i kwotami oraz PDF, w którym da się szukać – a pozycje niepewne Nexus oznacza, zamiast je zgadywać.",
    dla: "Małe biuro rachunkowe",
    zakres: [
      "Odczyt tekstu po polsku",
      "Stos dzielony na dokumenty",
      "Wynik w PDF, DOCX i arkuszu",
      "Szukanie w całym archiwum",
    ],
  },
  {
    nazwa: "Materiał do decyzji",
    opis: "Sprawdzasz jedno zdanie, zamiast wierzyć całemu streszczeniu. Każde twierdzenie w raporcie ma przypis do źródła, więc spór o wniosek kończy się otwarciem strony, a nie powtórnym czytaniem trzydziestu kart.",
    dla: "Małe biuro przed decyzją",
    zakres: [
      "Kolekcje źródeł i notatek",
      "Przypis przy każdym twierdzeniu",
      "Pytanie własnymi słowami",
    ],
  },
];

export const FUNKCJONALNOSCI: Funkcjonalnosc[] = [
  {
    grupa: "Rozmowa",
    nazwa: "Historia rozmów",
    opis: "Każda sprawa zostaje w swoim wątku razem z plikami i wynikami. Do rozmowy sprzed miesiąca wracasz bez szukania.",
  },
  {
    grupa: "Rozmowa",
    nazwa: "Mowa",
    opis: "Dyktujesz, zamiast pisać, a odpowiedź słyszysz polskim głosem. Działa w przeglądarce na komputerze i w telefonie.",
  },
  {
    grupa: "Rozmowa",
    nazwa: "Praca w tle",
    opis: "Długie zadanie idzie własnym torem. Widzisz każdy krok z nazwą narzędzia i czasem, a rozmowę prowadzisz dalej.",
  },
  {
    grupa: "Dokumenty",
    nazwa: "Rozpoznawanie tekstu",
    opis: "Skan, zdjęcie i PDF wracają jako plik, w którym da się szukać. Nexus prostuje krzywe strony i rozpoznaje polskie znaki.",
  },
  {
    grupa: "Dokumenty",
    nazwa: "Zamiana formatów",
    opis: "PDF, DOCX, PPTX, arkusze, obrazy i nagrania w obie strony. Nie instalujesz pakietu biurowego.",
  },
  {
    grupa: "Dokumenty",
    nazwa: "Porządek w PDF",
    opis: "Stos skanów rozdzielony na osobne dokumenty, pliki połączone w jeden, strony ustawione po kolei.",
  },
  {
    grupa: "Dokumenty",
    nazwa: "Tłumaczenie dokumentów",
    opis: "DOCX, PPTX i PDF wracają w innym języku z nienaruszonym układem. Tabele, podpisy i numeracja zostają na miejscu.",
  },
  {
    grupa: "Dokumenty",
    nazwa: "Skład do druku",
    opis: "Oferta, raport, CV i umowa złożone tak, jak składa je drukarnia – z krojem, światłem i numeracją stron.",
  },
  {
    grupa: "Biuro",
    nazwa: "Poczta",
    opis: "Podłączasz swoje skrzynki i czytasz je w tym samym oknie co resztę pracy. Odpowiedź przygotowuje Nexus, wysyłasz ją Ty.",
  },
  {
    grupa: "Biuro",
    nazwa: "Kalendarz",
    opis: "Terminy w widoku dnia, tygodnia i miesiąca. Te same wydarzenia widzisz na komputerze i w telefonie.",
  },
  {
    grupa: "Biuro",
    nazwa: "Chmura osobista",
    opis: "Miejsce na pliki zależne od planu – podaje je cennik. Poczta zostaje u Twojego dostawcy i nie zajmuje tego miejsca. W planach Professional i Ultra AI wersje plików oraz synchronizacja z komputerem.",
  },
  {
    grupa: "Biuro",
    nazwa: "Pliki i archiwa",
    opis: "Wyniki zadania pakujesz w jedno archiwum albo odkładasz w chmurze. Nexus sprawdzi też, co jest w pliku, zanim zacznie pracę.",
  },
  {
    grupa: "Obraz i dźwięk",
    nazwa: "Projekt graficzny",
    opis: "Logo, plakat, ulotka, ikona i baner powstają od zera w rozmowie. Dostajesz PNG do sieci, SVG do edycji i PDF do druku.",
  },
  {
    grupa: "Obraz i dźwięk",
    nazwa: "Obróbka zdjęć",
    opis: "Korekta kolorów i ostrości, powiększanie bez rozmycia, usuwanie i podmiana tła, wymazywanie zbędnych obiektów.",
  },
  {
    grupa: "Obraz i dźwięk",
    nazwa: "Transkrypcja nagrań",
    opis: "Nagranie wraca jako tekst ze znacznikami czasu, razem z plikiem napisów SRT lub VTT.",
  },
  {
    grupa: "Obraz i dźwięk",
    nazwa: "Montaż filmu",
    opis: "Ze zdjęć i klipów powstaje gotowy film z napisami i podkładem, w kadrze pionowym albo poziomym.",
  },
  {
    grupa: "Obraz i dźwięk",
    nazwa: "Animacja wyjaśniająca",
    opis: "Wykres, wzór albo schemat pokazany w ruchu, gdy rzecz trudniej opisać słowami niż zobaczyć.",
  },
  {
    grupa: "Wiedza i badania",
    nazwa: "Baza wiedzy",
    opis: "Własne dokumenty, w których pytasz własnymi słowami. Odpowiedź wraca z fragmentem, nazwą pliku i numerem strony.",
  },
  {
    grupa: "Wiedza i badania",
    nazwa: "Przegląd źródeł",
    opis: "Nexus czyta strony i prace naukowe, odkłada je w kolekcji i składa raport z przypisem przy każdym twierdzeniu.",
  },
  {
    grupa: "Wiedza i badania",
    nazwa: "Praca w przeglądarce",
    opis: "Nexus otwiera stronę, klika i wypełnia pola, gdy zwykły odczyt strony nie wystarcza. Sięganie do cudzych stron włączasz osobno.",
  },
  {
    grupa: "Wytwarzanie",
    nazwa: "Sesje kodu",
    opis: "Praca nad repozytorium w oknie aplikacji: przegląd zmian, uruchamianie testów, historia przebiegów.",
  },
  {
    grupa: "Wytwarzanie",
    nazwa: "Twórca stron",
    opis: "Opisujesz stronę, oglądasz szkic na żywo, a publikację pod adresem Nexusa (/s/nazwa-strony/) zatwierdzasz samodzielnie. Własnej domeny Nexus nie podpina.",
  },
  {
    grupa: "Wytwarzanie",
    nazwa: "Gotowe aplikacje",
    opis: "Panel, stronę sprzedażową albo sklep zakładasz z gotowego szablonu i przebierasz w swoją markę, zamiast pisać go od zera.",
  },
  {
    grupa: "Urządzenia",
    nazwa: "Aplikacja na urządzeniu",
    opis: "Instalacja z przeglądarki na komputerze i telefonie: własne okno, ikona na pulpicie, powiadomienia. Bez sklepu z aplikacjami.",
  },
  {
    grupa: "Urządzenia",
    nazwa: "Pomoc przy komputerze",
    opis: "Po włączeniu połączenia Nexus znajdzie plik na dysku, sprawdzi stan sprzętu i zrobi zrzut okna. Zmiany wykonuje po Twojej zgodzie.",
  },
];

/** Pytanie cennika, do którego odpowiedzi strona cennika dopisuje kwoty z serwera. */
export const PYTANIE_O_CENE_PORTALU = "Ile kosztuje Danaco Nexus na start?";

export const PYTANIA: { pytanie: string; odpowiedz: string }[] = [
  {
    pytanie: "Jak zacząć?",
    odpowiedz:
      "Załóż konto Nexus Home na danaco-nexus.pl – jedno konto otwiera wszystkie aplikacje platformy. Plan wybierasz w panelu konta, a asystent Nexus pracuje w planach, które mają go w zawartości. Potem opisujesz zadanie, dołączasz pliki i odbierasz wynik, bez instalacji.",
  },
  {
    pytanie: "Czy trzeba coś instalować?",
    odpowiedz:
      "Nie. Wystarczy przeglądarka. Nexusa możesz dodatkowo otworzyć jako osobne okno na komputerze i telefonie, zainstalować jako aplikację na Androidzie albo pobrać Nexus Desktop na Windows. Każda z nich jest tylko dodatkiem do przeglądarki.",
  },
  {
    pytanie: "Jak wygląda uruchomienie konta?",
    odpowiedz:
      "Zakładasz konto Nexus Home swoim adresem e-mail i tym samym kontem logujesz się do aplikacji – jedno konto prowadzi subskrypcję i wpuszcza do Nexusa. Na serwerze niczego nie instalujesz. Dostęp do poczty, kalendarza i chmury ustawiasz raz, przy pierwszym uruchomieniu.",
  },
  {
    pytanie: PYTANIE_O_CENE_PORTALU,
    // Kwoty dopisuje strona cennika z `GET /api/payments/pricing` (ta sama funkcja co na stronie
    // produktu, `landing/prices.ts`) — tu zdanie, które jest prawdą także bez odpowiedzi serwera.
    odpowiedz:
      "Plany zaczynają się od bezpłatnego. Plany z asystentem Nexus obejmują rozmowę, pracę na plikach, rozpoznawanie tekstu ze skanów, wyszukiwanie i chmurę osobistą, a wyższe z nich – wielokrotność zakresu pracy i więcej miejsca na pliki. Ceny podajemy netto. Aktualne ceny wszystkich planów są w cenniku na tej stronie.",
  },
  {
    pytanie: "Czy mogę zrezygnować?",
    odpowiedz:
      "Tak, w każdej chwili – w panelu konta Nexus Home, do którego prowadzi moduł „Twój plan” w aplikacji. Rezygnację potwierdzasz w rozliczeniach, plan działa do końca opłaconego okresu, a dane zostają na koncie.",
  },
  {
    pytanie: "Gdzie leżą moje dane?",
    odpowiedz:
      "Na serwerze w Unii Europejskiej, na Twoim koncie – nawet 2 GB miejsca. Na Twoim urządzeniu zostaje tylko interfejs.",
  },
  {
    pytanie: "Kto widzi moje pliki?",
    odpowiedz:
      `Pliki, rozmowy, pocztę i kalendarz widzi wyłącznie właściciel konta. ${OPIS_DANYCH_POZA_SERWEREM} Odczyt stron przez dodatek do przeglądarki, SMS-y i ekran telefonu wymagają Twojej zgody.`,
  },
  {
    pytanie: "Co się dzieje z danymi po usunięciu konta?",
    odpowiedz:
      "Konto usuwasz samodzielnie w panelu konta Nexus Home. Operacja wymaga hasła i słowa potwierdzenia, kasuje konto razem z rozmowami, plikami, bazą wiedzy, stronami, projektami i chmurą, i nie da się jej cofnąć. Zanim ją potwierdzisz, pobierz to, co chcesz zachować. Zostają wyłącznie dokumenty rozliczeniowe, które przechowujemy z mocy prawa.",
  },
  {
    pytanie: "Co z pocztą – czy dostaję własny adres?",
    odpowiedz:
      "Dziś podłączasz własne konta IMAP i SMTP – także kilka naraz; wiadomości zostają u Twojego dostawcy, bo Nexus nie prowadzi ich kopii. Adresy @nexus.mail.pl, na przykład jan.nowak@nexus.mail.pl, są w przygotowaniu – ruszą wraz z uruchomieniem Nexus Mail. Dostajesz taki adres razem z kontem Nexus Home: to jednocześnie Twoja skrzynka, a Nexus nie zakłada osobnych skrzynek. Adres kończy się na @nexus.mail.pl, nie na @nexus.pl – domena nexus.pl należy do kogoś innego.",
  },
  {
    pytanie: "Pod jakim adresem staje opublikowana strona?",
    odpowiedz:
      "Pod adresem Nexusa, w postaci /s/nazwa-strony/. Publikację zatwierdzasz samodzielnie, agent może o nią tylko poprosić. Własnej domeny Nexus na razie nie podpina.",
  },
  {
    pytanie: "Co Nexus robi bez pytania, a co dopiero po zatwierdzeniu?",
    odpowiedz:
      "Czyta, szuka, przelicza i przygotowuje pliki bez pytania. Na Twój przycisk czeka to, co wychodzi poza Nexusa i widzi to ktoś jeszcze. Tak działa wysyłka wiadomości, usunięcie wydarzenia z kalendarza, publikacja strony i polecenie na Twoim komputerze.",
  },
  {
    pytanie: "Czy pracę widać na telefonie?",
    odpowiedz:
      "Tak. Ta sama rozmowa, te same pliki i te same zadania są w telefonie, w przeglądarce i w aplikacji na komputerze, bo wszystko leży na serwerze. Zadanie zlecone rano na komputerze dokończysz w drodze.",
  },
];

export const KONTAKT = {
  adresPoczty: "support@danaco-nexus.pl",
  opis: "Odpowiadamy w dni robocze na podany adres. Napisz, co masz do zrobienia i na jakich plikach pracujesz – wskażemy plan i pierwsze zadanie.",
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
