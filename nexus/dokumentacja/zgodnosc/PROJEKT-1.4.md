# Dokumenty prawne w wersji 1.4 — projekt do akceptacji

| | |
|---|---|
| **Status** | **Projekt do akceptacji prawnika i właściciela — nieopublikowany.** W mocy jest wersja 1.3. |
| **Tekst projektu** | [`frontend/src/portal/tresc-prawna-projekt.ts`](../../frontend/src/portal/tresc-prawna-projekt.ts) — lista zmian „stare → nowe” nakładanych na wersję obowiązującą (`tresc-prawna.ts`) |
| **Data przygotowania** | 2026-09-28 |
| **Źródło zmian** | plan naprawy (Z36–Z38) i plan naprawczy lejka (S19) z 28.09.2026; akapity polityki z [README, rozdz. 6](README.md#6-gotowe-brzmienie-brakujących-akapitów-polityki-do-zatwierdzenia) |
| **Przełącznik** | `NEXUS_PORTAL_ZGODA_REGULAMINU` — pole akceptacji regulaminu w rejestracji; **domyślnie wyłączony**, włączenie po akceptacji brzmienia. Od 07.10.2026 rejestracja jest w Nexus Home i przełącznika nie ma: pole akceptacji trzeba zbudować w rejestracji Home (rejestr zgód `portal_zgody` już tam jest) |

Ten dokument nie jest opinią prawną. Zbiera zmiany, ich powód i decyzje, na które każda czeka.

## 1. Stan

- Strony `/portal/regulamin`, `/portal/prywatnosc` i `/portal/cookies` pokazują wersję 1.3. Projekt 1.4
  nie jest importowany przez żadną stronę — pilnuje tego test `tresc-prawna-projekt.test.ts`.
- Mechanizm akceptacji regulaminu przy rejestracji jest w kodzie (rejestr zgód `portal_zgody`, pole
  w formularzu), ale nieczynny, dopóki przełącznik jest wyłączony: formularz wygląda jak dotąd,
  a serwer niczego nie wymaga ani nie zapisuje.
- Ten sam przełącznik włącza pola przed kasą w module Płatności (akceptacja regulaminu i żądanie
  rozpoczęcia świadczenia, zapis `kasa` i `natychmiastowe-wykonanie` w rejestrze zgód) oraz w sesji kasy
  Stripe akceptację regulaminu, NIP i adres nabywcy (S29). Przed włączeniem: adres regulaminu w panelu
  Stripe (patrz rozdz. 4).
- Zapowiedzi zmian nie wysłano. Procedura: `nexus-home-cli zmiana-dokumentow` w Nexus Home (14 dni, regulamin § 14).

## 2. Jak opublikować po akceptacji

1. Prawnik i właściciel akceptują brzmienie zmian z rozdz. 3 i 4 (albo wskazują poprawki).
2. Właściciel ustala datę wejścia w życie — co najmniej 14 dni od wysłania zapowiedzi.
3. Nowe brzmienie rozdziałów przenosi się do `frontend/src/portal/tresc-prawna.ts` (plik bez importów —
   witryna wczytuje go w izolacji), `WERSJA = "1.4"`, `OBOWIAZUJE_OD` = data z pkt 2; te same wartości
   w `REGULAMIN_WERSJA` i `REGULAMIN_DATA` (`backend/nexus/portal/korespondencja.py`). Plik projektu
   się usuwa.
4. Zapowiedź: `nexus-home-cli zmiana-dokumentow --wyslij` (Nexus Home, `deploy/README.md`) z datą z pkt 2 i listą zmian (do 5 zdań).
5. W dniu wejścia w życie: wydanie aplikacji z wersją 1.4, eksport do witryny
   (`node narzedzia/przenies-tresc-prawna.mjs`), włączenie `NEXUS_PORTAL_ZGODA_REGULAMINU=1`
   w konfiguracji produkcji i przedsionka.

## 3. Zmiany w projekcie

Kolumna „Czeka na” wskazuje decyzję właściciela (numeracja planu naprawy: D…, planu lejka: D… lejka)
albo wdrożenie w kodzie, bez którego zdanie nie byłoby prawdziwe. Kolejność wierszy: Z37, S19, Z38 —
tak jak zmiany w pliku projektu.

| Nr | Zadanie | Dokument, miejsce | Zmiana | Czeka na |
|---|---|---|---|---|
| 1 | Z37 | regulamin § 4 ust. 1 | rejestracja wymaga akceptacji regulaminu; zapis wersji i daty | akceptacja brzmienia; włączenie przełącznika |
| 2 | Z37 | regulamin § 5 ust. 4 | akceptacja regulaminu w kasie płatności przed zapłatą | wdrożenie w kasie Stripe (tor płatności: `consent_collection`, `custom_text`), adres regulaminu w panelu Stripe dla trybu testowego i live (D17) |
| 3 | Z37 | regulamin § 5 ust. 6 | bez „albo rocznym” — tylko okres miesięczny | decyzja o planie rocznym (D17, S54 lejka) |
| 4 | Z37 | regulamin § 15 | numer i data wersji | data wejścia w życie |
| 5 | Z37 | polityka rozdz. 3, 4 i 8 | nowa kategoria „Akceptacja regulaminu”: dane, cel i podstawa (art. 6 ust. 1 lit. b i f), okres — do usunięcia konta | pytanie 3 z rozdz. 5 |
| 6 | S19 | regulamin § 1 | przedłużenie „jedną z kwot podanych w Aplikacji” zamiast „kwotą wskazaną przez Użytkownika” (poprawka podwójnej kropki po „Sp. z o.o.” weszła już do tekstu obowiązującego) | S05 — przy wariancie A (saldo i koszt zadania widoczne w aplikacji) zdanie o wewnętrznej jednostce się zmienia |
| 7 | S19 | regulamin § 2 pkt 4 | konto próbne: akceptacja regulaminu, zakres pracy zamiast „kredytów”, termin 2 dni, **praca nie przechodzi na Konto klienta** (stan do S32) | wpięcie akceptacji na `/wyprobuj` (tor kont próbnych); brzmienie docelowe po S32 — wersja 1.5 |
| 8 | S19 | regulamin § 5 ust. 7 | „Faktury wystawia Usługodawca za pośrednictwem Stripe” | S06 (z księgowością): faktury dla nabywców z NIP i KSeF |
| 9 | S19 | regulamin § 5 ust. 12 | stałe kwoty doładowania: 20, 50, 100, 150 albo 200 zł (test `test_dokumenty_prawne.py` porównuje z `KWOTY_DOLADOWANIA_GR`) | — |
| 10 | S19 | polityka rozdz. 3, 4 i 10 | kredyty nazwane wewnętrzną jednostką rozliczania zakresu pracy; bez obietnicy „pokazania, za co kredyty zeszły” (aplikacja tego nie pokazuje); konto próbne bez „mniejszego przydziału” | S05 |
| 11 | Z38 | polityka rozdz. 3 (tabela) | nowe kategorie: dziennik dostępu serwera WWW, wizerunek na zdjęciach i nagraniach, praca z dodatkiem do przeglądarki, treść SMS (Android), zawartość ekranu (Android), zaproszenia do grupy | D18: czy przetwarzanie wizerunku zostaje dostępne klientom — przy „nie” wiersz i akapit „Wizerunek” wypadają, a agent traci programy twarzy |
| 12 | Z38 | polityka rozdz. 3 (akapity) | jak działają: wizerunek (programy serwera zamiast usuniętego narzędzia rozpoznawania twarzy), dodatek (odczytana treść trafia do rozmowy i do silnika), SMS-y, zawartość ekranu, zaproszenia; kto jest administratorem danych osób trzecich (użytkownik — rozstrzygnięcie właściciela z 21.09.2026) | pytania 5 i 6 z rozdz. 5 |
| 13 | Z38 | polityka rozdz. 6 | odbiorcy nazwani wprost: DuckDuckGo, Semantic Scholar, OpenAlex, Crossref, arXiv (zapytanie bez adresu IP użytkownika) i strony otwierane przez agenta | — |
| 14 | Z38 | polityka rozdz. 7 | do zawarcia umów powierzenia (Z39) bez twierdzenia, że instrument transferu „wskazuje umowa” — instrumenty z warunków dostawców, wykaz po zawarciu umów | D19 (umowy powierzenia), pytanie 7 z rozdz. 5 |
| 15 | Z38 | polityka rozdz. 8 | dziennik dostępu 30 dni (= `roll_keep_for 720h` bramy, w `/etc/caddy/witryny/danaco-nexus.caddy` od 28.09.2026); zaproszenie do grupy — ważne 14 dni, zapis usuwany z grupą | D18: okres dzienników **aplikacji** (journald bez limitu czasu, rotacja według miejsca) i dziennika poczty — w projekcie jeszcze ich nie ma |

### 3.1 Czego projekt jeszcze nie ma — warunki publikacji 1.4

| Sprawa | Dlaczego czeka | Od czego zależy |
|---|---|---|
| Zapis źródła pierwszego wejścia i zdarzeń lejka (polityka rozdz. 3, 4 i 8) | kodu jeszcze nie ma w gałęzi; akapit ma opisać to, co zapisuje kod, a zapis ma się włączyć dopiero po wejściu 1.4 w życie | S17 lejka (tor pomiaru); brzmienie według jego zakresu i opinii radcy (D8 lejka) |
| Agregaty dziennika dostępu bez adresów IP | agregaty jeszcze nie powstają (timer spoza repozytorium aplikacji) | SEO Z11 / S23 lejka |
| **Kopie zapasowe — polityka rozdz. 8 mówi „14 dni”** | dziś to nieprawda: timer kopii jest wyłączony (audyt, Z17); także wersja 1.3 twierdzi to samo | Z17 (tor serwerowy) i D02 — liczba dni kopii lokalnych; wpis w 1.4 dopiero wtedy |
| Okres dzienników aplikacji i dziennika poczty | journald bez limitu czasu, rotacja według miejsca | D18 |
| Akceptacja regulaminu na `/wyprobuj` i w kasie | § 2 pkt 4 i § 5 ust. 4 opisują mechanizm, którego wpięcie należy do torów kont próbnych i płatności | `/wyprobuj` — wdrożenie w torze kont próbnych; kasa — w kodzie za przełącznikiem (S29), przed włączeniem adres regulaminu w panelu Stripe |
| Ta sama wersja w witrynie | witryna wczytuje `tresc-prawna.ts` z gałęzi `main` | publikacja w aplikacji, potem `node narzedzia/przenies-tresc-prawna.mjs` |
| Notatka prawnika w `dokumentacja/zgodnosc` | kryterium S19 | opinia radcy (Z02) |
| Zapowiedź pocztą do aktywnych kont | procedura `zmiana-dokumentow` wymaga działającej poczty systemowej | S10 lejka (poczta), potem `nexus-home-cli zmiana-dokumentow --wyslij` |

## 4. Brzmienia poza dokumentami (do akceptacji)

| Gdzie | Brzmienie projektu | Uwagi |
|---|---|---|
| Pole wyboru w rejestracji (`backend/nexus/portal/zgody.py`, `TRESC_AKCEPTACJI`) | „Akceptuję regulamin Danaco Nexus (wersja 1.3 z 28 września 2026).” — numer i data z bieżącej wersji | pod polem zdanie informacyjne: „Przeczytaj regulamin. Jak przetwarzamy dane, opisuje polityka prywatności.” z odsyłaczami; polityki się nie akceptuje, dlatego jest poza polem |
| Wejście bez rejestracji `/wyprobuj` | to samo pole przed założeniem konta próbnego (`rodzaj="konto-probne"`) | wdrożenie w torze kont próbnych (`/api/auth/gosc`, `WejscieGoscia.tsx`) |
| Kasa Stripe (`custom_text.terms_of_service_acceptance`) | „Akceptuję [regulamin Danaco Nexus](https://danaco-nexus.pl/portal/regulamin).” | w kodzie za tym samym przełącznikiem (S29: `zgody.TRESC_KASY_STRIPE`, adres z `NEXUS_PORTAL_PUBLIC_URL`); przed włączeniem adres regulaminu w panelu Stripe (tryb testowy i live), inaczej Stripe odrzuci sesję kasy |
| Przed kasą w aplikacji — akceptacja regulaminu | to samo pole co w rejestracji: „Akceptuję regulamin Danaco Nexus (wersja 1.3 z 28 września 2026).” | w kodzie za tym samym przełącznikiem (S29): moduł Płatności, ekran planów; zapis `rodzaj="kasa"` w rejestrze zgód |
| Przed kasą w aplikacji — żądanie rozpoczęcia świadczenia | „Chcę, żeby Danaco Nexus zaczął działać od razu, przed upływem 14 dni na odstąpienie od umowy. Wiem, że po pełnym wykonaniu usługi prawo odstąpienia wygaśnie, a jeśli odstąpię wcześniej, zapłacę za część usługi wykonaną do tej chwili.” | w kodzie za tym samym przełącznikiem (S29: `zgody.TRESC_WYKONANIA`, zapis `rodzaj="natychmiastowe-wykonanie"`); brzmienie zależy od odpowiedzi na pytanie 1 z rozdz. 5 |

## 5. Pytania do prawnika

1. Który reżim odstąpienia stosuje się do Nexusa (usługa czy usługa cyfrowa w rozumieniu ustawy
   o prawach konsumenta), jakie brzmienie żądania rozpoczęcia świadczenia przed upływem terminu
   odstąpienia jest właściwe i czy przy odstąpieniu konsument płaci za część wykonaną (regulamin § 6)?
2. Czy funkcja odstąpienia w interfejsie („przycisk odstąpienia” z dyrektywy 2023/2673) ma powstać
   przed polską transpozycją, czy do tego czasu wystarcza oświadczenie e-mailem (§ 6)? (D17)
3. Czy zapis akceptacji regulaminu ma przetrwać usunięcie konta jako dowód zawarcia umowy
   (art. 6 ust. 1 lit. f RODO, okres przedawnienia roszczeń), czy znikać razem z kontem, jak dziś?
4. Czy uzupełnienie danych identyfikacyjnych usługodawcy (siedziba, KRS, NIP, REGON) w wersji 1.3
   bez zmiany numeru jest dopuszczalne jako uzupełnienie obowiązku informacyjnego (zrobione w Z36,
   do akceptacji przy scaleniu)?
5. Wizerunek: programy serwera przetwarzające twarze na zlecenie użytkownika (poprawa zdjęcia,
   podmiana twarzy, animacja portretu, synchronizacja ust) — czy wystarcza rola podmiotu
   przetwarzającego wobec osób na zdjęciach, czy potrzebna jest wyraźna zgoda przy pierwszym
   użyciu (art. 9 ust. 2 lit. a RODO) albo wyłączenie funkcji dla klientów (D18)?
6. Czy zdanie o roli administratora danych osób trzecich (akapit „Dane innych osób w tym, co
   przekazujesz”) wystarcza wobec konsumentów, a dla klientów biznesowych — czy potrzebny jest
   osobny wzór umowy powierzenia (plan: S56 lejka)?
7. Brzmienie rozdz. 7 polityki (przekazanie poza EOG) do czasu zawarcia i opisania umów
   powierzenia z dostawcami (Z39).
8. Dostępność usługi dla osób z niepełnosprawnościami (ustawa z 26 kwietnia 2024 r., Z70): zakres
   obowiązku (cała usługa czy zawieranie umowy na odległość), wyłączenie dla mikroprzedsiębiorców
   przy spółce holdingowej (D38) i projekt rozdziału regulaminu — [DOSTEPNOSC.md](DOSTEPNOSC.md).
