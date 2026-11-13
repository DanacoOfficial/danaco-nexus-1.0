# Danaco Nexus — własna usługa poczty na Stalwarcie: plan

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Wersja** | 2.0 — przepisany na Stalwarta, serwer poczty na serwerze Nexusa |
| **Status** | **Dokument historyczny**. Serwer Stalwart działa na serwerze Nexusa (jednostka `danaco-mail-server`, 11.10.2026), poczta systemowa portalu wychodzi; etapy 3–8 z sekcji „Etapy wdrożenia” (dostarczalność, pilotaż, zaostrzenie polityk, otwarcie dla planów) nie są wykonane |
| **Data** | 2026-10-11 |
| **Zmiana 12.10.2026** | Rejestracja konta w Nexus Home zakłada skrzynkę: **Nexus nie zakłada skrzynek** — skrzynkę `@nexus.mail.pl` zakłada rejestracja konta w Nexus Home; zakładanie skrzynki z Nexusa przy opłaconym planie (sekcje „Wpięcie w Nexusa” i „Rozgrzewanie domeny i adresu”, pozycja 8 tabeli etapów, `NEXUS_SKRZYNKI_KONTA`) zostało usunięte, a Nexus odsyła do skrzynki konta. Poczta bez limitów wysyłania, odbierania i korzystania ze skrzynki. Opis: `dokumentacja/integracje/nexus-home-zdarzenia-konta.md`; reszta dokumentu opisuje stan sprzed tych zmian i skrzynki założone wcześniej |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Własna usługa poczty dla kont z opłaconym planem — serwer, wpięcie w Nexusa, dostarczalność, nadużycia, RODO |
| **Klasa dokumentu** | Plan z rozstrzygnięciami projektowymi |
| **Odbiorcy** | właściciel produktu · wykonawca wdrożenia · radca prawny (sekcja „Procedura przy wpisie na listę blokującą i obowiązki operatora”) |
| **Zakres** | Skrzynka zakładana z poziomu Nexusa dla konta z opłaconym planem: serwer Stalwart, kod po stronie Nexusa, DNS, dostarczalność, nadużycia, RODO |
| **Poza zakresem** | Poczta systemowa Nexusa (odzyskiwanie hasła itp.) — wysyła ją Nexus Home; skrzynka właściciela na `danaco-group.pl` |
| **Źródła stanu faktycznego** | `deploy/poczta/` (instalacja, plan konfiguracji, jednostki) · `backend/nexus/skrzynki/` (klient, usługi, uzgodnienie, eksport, adresy) · `backend/nexus/mail.py` · `backend/nexus/api/modules/poczta.py` |
| **Zasada nadrzędna** | Operator poczty odpowiada za cudzą korespondencję. Każde rozstrzygnięcie wybiera rozwiązanie nudne i sprawdzone nad nowe i eleganckie. |

## Spis treści

1. [Decyzje wykonane](#1-decyzje-wykonane)
2. [Serwer](#2-serwer)
3. [Stos techniczny](#3-stos-techniczny)
4. [Wpięcie w Nexusa](#4-wpięcie-w-nexusa)
5. [Dostarczalność](#5-dostarczalność)
6. [Nadużycia i prawo](#6-nadużycia-i-prawo)
7. [Etapy wdrożenia](#7-etapy-wdrożenia)
8. [Ryzyka](#8-ryzyka)
9. [Serwer jest pośrednikiem, nie gospodarzem korespondencji](#9-serwer-jest-pośrednikiem-nie-gospodarzem-korespondencji)

---

## 1. Decyzje wykonane

| Sprawa | Decyzja |
|---|---|
| Domeny | `danaco-nexus.pl` (konta systemowe: `postmaster`, `abuse`, `dmarc`, `tlsrpt`, `noreply`, `support`, `administrator`) i `nexus.mail.pl` (skrzynki użytkowników) |
| Nazwa serwera (HELO, MX) | `mail.danaco-nexus.pl` |
| Miejsce | ten sam serwer, na którym działa Nexus; osobnego VPS-a nie ma |
| Oprogramowanie | Stalwart 0.16 (wersje i sumy w `deploy/poczta/README.md`) — jedna usługa zamiast zestawu Postfix, Dovecot i Rspamd |
| Kanał Nexus → serwer poczty | API zarządzania Stalwarta (JMAP po HTTP) na `127.0.0.1:8080`, klient `backend/nexus/skrzynki/klient.py` |
| Kto ma skrzynkę | każde konto Nexus Home: skrzynkę `@nexus.mail.pl` zakłada rejestracja w Home; Nexus skrzynek nie zakłada, a poczta nie zależy od planu ani od stażu konta |
| Kopie zapasowe | poza zakresem planu (decyzja właściciela z 11.10.2026) |

## 2. Serwer

Stalwart działa jako jednostka `danaco-mail-server` (`deploy/poczta/danaco-mail-server.service`), z danymi w
`/danaco-nexus/danaco-mail/server` (magazyn RocksDB). Nasłuchuje na portach 25 (SMTP), 465 i 587 (wysyłka),
993 (IMAP przez TLS); API zarządzania tylko na `127.0.0.1:8080`. Certyfikat `mail.danaco-nexus.pl` pochodzi z
magazynu Caddy i jest kopiowany do Stalwarta jednostką `danaco-mail-cert` (kontrola terminu: co najmniej 21 dni).

Warunki, które muszą być prawdziwe przed uruchomieniem ruchu:

- adres IP serwera ma wpis PTR `mail.danaco-nexus.pl` (IPv4; IPv6 dopiero po ustawieniu PTR),
- dostawca serwera nie blokuje wychodzącego portu 25,
- zapora przepuszcza 25, 465, 587, 993 i nie wystawia 8080.

Plik konfiguracji planu (`deploy/poczta/konfiguracja.ndjson`) ustawia domeny, certyfikat, nasłuchy, konta
systemowe, podpisy DKIM (RSA i Ed25519), trasy wychodzące i limity wysyłki (sekcja „Progi antyspamowe”). Kolejność instalacji i
wyniki prób opisuje `deploy/poczta/README.md`.

## 3. Stos techniczny

Stalwart jest jedną usługą dla SMTP, IMAP, filtrowania spamu i zarządzania kontami; konta i konfigurację trzyma
we własnej bazie, zmienianej wyłącznie przez API. Rozważono oprogramowanie złożone z osobnych programów
(Postfix, Dovecot, Rspamd z użytkownikami w PostgreSQL) i odrzucono je: więcej ruchomych części do aktualizacji
i spięcia, a kanał zarządzania i tak trzeba było dobudować.

Wady wybranego rozwiązania wprost:

- Stalwart wydaje nowe wersje co tydzień; aktualizacja tylko świadomą decyzją po lekturze informacji o wydaniu.
- Młodszy projekt niż Postfix i Dovecot — mniej doświadczeń eksploatacyjnych w sieci.
- Konta są w bazie Stalwarta, nie w PostgreSQL Nexusa: stan skrzynek wymaga uzgodnienia (sekcja „Cykl życia skrzynki a subskrypcja”).

## 4. Wpięcie w Nexusa

### 4.1. Zasada

Moduł Poczta **nie dowiaduje się, że skrzynka jest nasza**. Skrzynka Nexusa to zwykłe konto IMAP/SMTP zapisane
tą samą drogą co konto dodane ręcznie — różni się tym, że poświadczenia generuje Nexus. Cała ścieżka
(`nexus/mail.py`, `nexus/api/modules/poczta.py`, narzędzia `mail_*`, kolejka `biuro_oczekujace`) działa bez
zmian w logice poczty.

### 4.2. Miejsca w kodzie

| Ścieżka | Zawartość |
|---|---|
| `backend/nexus/skrzynki/model.py` | tabela skrzynek |
| `backend/nexus/skrzynki/klient.py` | kanał do serwera poczty (sekcja „Kanał między Nexusem a serwerem poczty”); protokół z implementacją HTTP i atrapą w testach |
| `backend/nexus/skrzynki/uslugi.py` | stan konta, hasła aplikacji, wznowienie, usunięcie (zakładanie usunięte) |
| `backend/nexus/skrzynki/uzgodnienie.py` | dobowe uzgodnienie ze stanem serwera poczty, w procesie roboczym (bez wstrzymywania) |
| `backend/nexus/skrzynki/eksport.py` | archiwum korespondencji do plików konta |
| `backend/nexus/skrzynki/konfiguracja.py` | ustawienia `NEXUS_SKRZYNKI_*` |
| `backend/nexus/api/modules/skrzynki.py` | trasy API skrzynek |
| `backend/tests/test_skrzynki.py` | testy z atrapą serwera poczty (`backend/tests/stalwart_atrapa.py`) |

### 4.3. Kanał między Nexusem a serwerem poczty

Poczta ma działać, gdy Nexus jest wyłączony na aktualizację, więc serwer poczty ma **własną** bazę kont, a Nexus
zmienia ją przez API zarządzania Stalwarta nasłuchujące wyłącznie na `127.0.0.1`. Klient pobiera sesję z
`/jmap/session`, bierze z `apiUrl` samą ścieżkę i uwierzytelnia się kluczem API (`NEXUS_SKRZYNKI_STALWART_KLUCZ_PLIK`,
plik o prawach 600). Hasła aplikacji zakłada samo konto skrzynki (Basic), bo administrator Stalwarta może je
przeglądać i odwoływać, ale nie zakładać. Bez adresu API i klucza moduł jest wyłączony, a uzgodnienie nic nie
robi. Operacje są idempotentne, bo uzgodnienie wywołuje je wielokrotnie.

### 4.4. Zakładanie skrzynki i konfiguracja bez hasła (model sprzed przeniesienia zakładania do Nexus Home — Nexus już skrzynek nie zakłada)

1. Użytkownik w module Poczta wybiera „Załóż skrzynkę w Nexusie” i podaje część adresu przed `@`.
2. Nexus sprawdza uprawnienie (sekcja „Cykl życia skrzynki a subskrypcja”) i nazwę:
   - od 3 do 30 znaków ASCII (małe litery, cyfry, kropka, myślnik), początek i koniec literą lub cyfrą, bez
     dwóch kropek pod rząd,
   - nazwy zastrzeżone: wszystkie z RFC 2142, `admin`, `root`, `noreply`, `no-reply`, `mailer-daemon`, `dmarc`,
     `tlsrpt` oraz każda zawierająca „nexus” albo „danaco”,
   - **adresy nie są nigdy ponownie wydawane** — zwolniony adres przekazany komuś innemu oznaczałby
     doręczanie mu cudzej korespondencji, w tym wiadomości resetujących hasła.
3. Nexus generuje hasło (`secrets.token_urlsafe(32)`), zakłada konto przez API i zapisuje je funkcją
   `nexus.mail.save_accounts()` w pliku kont modułu Poczta (prawa 600, podmiana atomowa) z polem `zrodlo: "nexus"`.
4. Moduł Poczta widzi kolejne konto i działa; użytkownik nie widzi hasła.

Skoro hasło zna tylko Nexus, **użytkownik nie może wpiąć skrzynki w zewnętrzny program pocztowy**. Dlatego od
pierwszego wydania istnieją osobne **hasła aplikacji** (własna etykieta, możliwość odwołania, pokazywane raz).

Pole `zrodlo: "nexus"` steruje interfejsem: konto Nexusa ma przycisk „Usuń skrzynkę” z ostrzeżeniem o utracie
treści, nie ma pól hasła i serwerów i nie da się go odłączyć trasą usuwania konta bez skasowania skrzynki —
inaczej powstałaby skrzynka-sierota.

### 4.5. Miejsce skrzynki w przestrzeni konta

Stan obowiązujący: poczta nie ma przydziału miejsca i nie wlicza się do przestrzeni konta
na pliki (`Limity.przestrzen_mb` z planu w Nexus Home); `zajete_miejsce` liczy tylko pliki. Zajętość skrzynki jest
mierzona wyłącznie do wyświetlenia na ekranie skrzynki. Uzgodnienie zdejmuje limit miejsca także ze skrzynek
założonych wcześniej, które go jeszcze miały.

### 4.6. Cykl życia skrzynki a subskrypcja

**Rozdział historyczny.** Opisuje model sprzed przeniesienia zakładania skrzynek do Nexus Home i zniesienia limitów poczty: wstrzymywanie skrzynek, karencja i
zawiadomienia zależne od planu oraz lista `nowe-skrzynki` nie obowiązują. Nexus niczego nie wstrzymuje ani nie
ogranicza; uzgodnienie wznawia skrzynki wstrzymane dawniej i zdejmuje z nich limity oraz wpis na liście nowych
skrzynek, a po usunięciu konta kasuje skrzynkę natychmiast.

**Kto miał prawo do skrzynki.** Tylko konto z opłaconym planem w stanie uprawniającym (`Limity.skrzynki` > 0; okres
próbny i konto bez planu: brak). Powód jest antyspamowy: darmowa skrzynka zakładana samoobsługowo to produkt,
który spamerzy zakładają masowo, a koszt incydentu ponoszą wszyscy użytkownicy domeny. Liczba skrzynek wynika z
planu w Nexus Home.

| Stan | Nadawanie | IMAP | Poczta przychodząca | Wyzwalacz |
|---|---|---|---|---|
| czynna | tak | pełny | przyjmowana | uprawniająca subskrypcja |
| wstrzymana | nie | tylko odczyt | odrzucana kodem 5xx | utrata uprawnienia albo wykrycie nadużycia |
| do usunięcia | nie | tylko odczyt | odrzucana | 30. dzień wstrzymania |
| skasowana | — | — | — | skasowanie treści i konta na serwerze; adres w nagrobkach |

- **Karencja 30 dni** w stanie wstrzymanej: treść jest do odczytu i eksportu, potem znika. Wartość musi być w
  regulaminie (Nexus Home).
- Poczta do skrzynki wstrzymanej jest **odrzucana**, żeby nadawca wiedział, że wiadomość nie doszła.
- Zawiadomienia: w chwili wstrzymania, po 7, 21 i 29 dniach — na adres kontaktowy konta, nie na adres skrzynki.
- **Eksport przed skasowaniem** tworzy archiwum ZIP z wiadomościami `.eml` w plikach konta; skasowanie skrzynki go
  nie rusza. Bez eksportu skasowanie nie byłoby do obrony ani wobec użytkownika, ani wobec art. 20 RODO.

**Skąd bierze się decyzja o stanie.** Plan konta zmienia się w Nexus Home, a Nexus nie dostaje o tym zdarzeń, więc
gwarancją jest **dobowe uzgodnienie** (`NEXUS_SKRZYNKI_UZGODNIENIE_CO_GODZIN`): dla każdej skrzynki liczy
uprawnienie z limitów planu, porównuje ze stanem na serwerze i wyrównuje; dokańcza założenia i usunięcia, które
przerwano, liczy terminy karencji, zapisuje zajętość, prowadzi listę `nowe-skrzynki` i przeładowuje ją w Stalwarcie.

**Klucz powiązania** to identyfikator konta (`owner_id`), nie login ani adres e-mail. `usun_konto` w Nexusie
kasuje skrzynkę natychmiast, bez karencji — użytkownik kasujący konto wyraża wolę wprost.

## 5. Dostarczalność

### 5.1. Rekordy DNS

Rekordy zakłada `repozytorium/platforma/domeny/ustaw-dns.py` (API OVH), nie ręka. Dla obu domen (`<D>`):

| Nazwa | Typ | Wartość | Uwagi |
|---|---|---|---|
| `mail.danaco-nexus.pl` | A | adres serwera | nazwa HELO, musi zgadzać się z PTR |
| `mail.danaco-nexus.pl` | AAAA | adres IPv6 | dopiero po ustawieniu i sprawdzeniu PTR dla IPv6 |
| `<D>` | MX | `10 mail.danaco-nexus.pl.` | jeden MX; zapasowy MX bez własnej filtracji to zaproszenie do omijania filtrów |
| `<D>` | TXT | `v=spf1 mx -all` | nikt inny nie wysyła w naszym imieniu |
| `<selektor>._domainkey.<D>` | TXT | klucz publiczny DKIM | selektory `r202609` (RSA) i `e202609` (Ed25519), rotacja raz w roku |
| `_dmarc.<D>` | TXT | `v=DMARC1; p=none; rua=mailto:dmarc@…; fo=1; adkim=s; aspf=s` | start; zaostrzanie w sekcji „Rozgrzewanie domeny i adresu” |
| `_smtp._tls.<D>` | TXT | `v=TLSRPTv1; rua=mailto:tlsrpt@…` | raporty o niepowodzeniach TLS |
| `_mta-sts.<D>` i `mta-sts.<D>` | TXT, A | polityka MTA-STS | `mode: testing`, po 30 dniach bez zgłoszeń `enforce`; pliki w `deploy/poczta/www/mta-sts` |

DNSSEC włączyć na strefie. DANE/TLSA nie w pierwszym wydaniu: rekord musi być zmieniany razem z odnowieniem
certyfikatu, a rozjazd oznacza ciche odrzucanie poczty przez nadawców weryfikujących DANE.
Skrzynki `postmaster@`, `abuse@`, `dmarc@` i `tlsrpt@` muszą istnieć i być czytane przez człowieka od pierwszego dnia.

### 5.2. Rozgrzewanie domeny i adresu

| Okres | Wolumen | Co się dzieje | Warunek przejścia dalej |
|---|---|---|---|
| tygodnie 1–2 | 5–10 dziennie | tylko skrzynki testowe u Gmail, Outlook.com, WP, Onet, Interia, o2, Yahoo; każda wiadomość czytana z nagłówkami | SPF, DKIM i DMARC zdane, wiadomość w Odebranych |
| tygodnie 3–4 | 50–100 dziennie | 5–10 użytkowników pilotażowych; codzienny przegląd raportów DMARC i odrzuceń | zero odrzuceń reputacyjnych |
| tydzień 5 | — | DMARC `p=quarantine; pct=100` | 7 dni bez wzrostu odrzuceń |
| tygodnie 6–8 | rosnący pułap | otwarcie dla subskrybentów; pułap całodomenowy 200 dziennie, mnożony przez 1,5 co trzy dni | brak wpisów na listy, brak skoku odbić |
| tygodnie 8–9 | pełny | DMARC `p=reject`, MTA-STS `enforce`, zdjęcie pułapu całodomenowego | — |

Realny czas dojścia do dobrej dostarczalności to 6–10 tygodni przy zerze incydentów; większość to czekanie na
etapy DMARC. Usługa wysyła wyłącznie korespondencję jeden-do-jednego pisaną przez człowieka i zatwierdzaną
kliknięciem, więc poprzeczka jest niższa niż dla wysyłki masowej. Jeden incydent nadużycia cofa harmonogram o
2–6 tygodni.

### 5.3. Pętle zwrotne i monitorowanie

| Dostawca | Narzędzie | Uwagi |
|---|---|---|
| Microsoft | SNDS i JMRP | bezpłatne, rejestracja na adres IP, wymaga działającego `abuse@` |
| Google | Postmaster Tools | wymaga rekordu TXT; przy naszych wolumenach panel będzie w większości pusty |
| Yahoo, AOL | CFL | rejestracja na domenę |
| WP, Onet, Interia, o2 | brak | brak publicznych pętli zwrotnych — stałe konta testowe, sprawdzane raz w tygodniu |
| listy blokujące | timer systemd | raz na godzinę adres w `zen.spamhaus.org`, `b.barracudacentral.org`, `bl.spamcop.net`, domena w `dbl.spamhaus.org`; wpis → alarm |
| raporty DMARC | parser | raporty `rua` trafiają na `dmarc@` jako skompresowany XML; bez parsera nikt ich nie przeczyta |

Alarm o wpisie na liście blokującej dochodzi przez `danaco-powiadom` ([alarmy](../eksploatacja/ALERTS.md)).
Nie reagować na UCEPROTECT poziomu 2 i 3 ani na backscatterer.org — wpisują całe sieci.

### 5.4. Odbicia

- Wszystkie odrzucenia w trakcie sesji SMTP (nieistniejący adresat, przepełniona skrzynka, przekroczony próg) —
  nigdy „przyjmij i odbij”.
- Odbicia wiadomości wysłanych przez użytkownika trafiają do jego skrzynki i są dodatkowo zliczane po stronie
  serwera; udział twardych odbić powyżej 15% w godzinie to sygnał przejętego konta (sekcja „Wykrywanie przejętych kont”).
- Pełny potok obsługi odbić z listą adresów wyłączonych z wysyłki to narzędzie nadawcy masowego — nie budujemy go.

## 6. Nadużycia i prawo

### 6.1. Progi antyspamowe

Jednakowe dla wszystkich kont, niezależne od planu; realizuje je plan konfiguracji Stalwarta
(`deploy/poczta/konfiguracja.ndjson`, wyniki prób w `deploy/poczta/README.md`):

| Próg | Wartość |
|---|---|
| adresatów w jednej wiadomości | 100 |
| rozmiar wiadomości | 50 MiB |

Decyzja właściciela z 12.10.2026: poza tymi dwoma zabezpieczeniami protokołu poczta nie ma limitów — ani na konto, ani na
godzinę czy dobę, ani zależnych od stażu skrzynki albo planu (plan hosta `deploy/poczta/konfiguracja.ndjson` nie ma
progu nowych skrzynek). Powtarzającym się nadużyciem zajmuje się procedura z sekcji „Procedura przy wpisie na listę blokującą i obowiązki operatora”.

### 6.2. Wykrywanie przejętych kont

Sygnały liczone w dobowym uzgodnieniu i z dzienników Stalwarta: nagły wzrost liczby adresatów, udział twardych
odbić powyżej 15% w godzinie, logowania IMAP/SMTP z wielu krajów, wysyłka poza zwykłymi godzinami konta. Skrzynka
z sygnałem ocenia operator według sekcji „Procedura przy wpisie na listę blokującą i obowiązki operatora” — Nexus nie wstrzymuje skrzynek automatycznie.

### 6.3. Procedura przy wpisie na listę blokującą i obowiązki operatora

1. Zatrzymać wysyłkę w ciągu minut od alarmu — pułap całodomenowy na zero.
2. Ustalić konto źródłowe po dzienniku wysyłek, wstrzymać skrzynkę.
3. Zgłosić usunięcie z listy (każda lista ma własną procedurę), dopiero po usunięciu przyczyny.
4. Wznowić wysyłkę stopniowo, jak w sekcji „Rozgrzewanie domeny i adresu”.

Do rozstrzygnięcia przez radcę: czy przy zakresie z sekcji „Serwer jest pośrednikiem, nie gospodarzem korespondencji” i poczcie jako usłudze dodanej do usługi głównej
powstaje obowiązek rejestracyjny operatora telekomunikacyjnego i w jakim zakresie obowiązuje tajemnica
komunikacji. Stanowisko właściciela z 20.09.2026 (wiążące do czasu opinii): hosting i skrzynka jako przestrzeń i
narzędzie w ramach usługi głównej nie są działalnością telekomunikacyjną; Danaco gwarantuje ochronę danych przed
dostępem osób trzecich, zachowanie danych do 30 dni po zakończeniu usługi i natychmiastowe skasowanie przy
usunięciu konta. Operator odpowiada też za podprzetwarzających (dostawca serwera — OVH) — standardową umowę powierzenia
użytkownik przyjmuje przy zakładaniu konta w Nexus Home ([`../zgodnosc/DPA.md`](../zgodnosc/DPA.md)).

## 7. Etapy wdrożenia

| Etap | Czynność | Warunek ukończenia |
|---|---|---|
| 0 | decyzje właściciela i opinia radcy (sekcja „Procedura przy wpisie na listę blokującą i obowiązki operatora”) | rozstrzygnięcia zapisane |
| 1 | instalacja Stalwarta i konfiguracja (`deploy/poczta/instaluj.sh`, `zastosuj.sh`) | porty 25/465/587/993 podają certyfikat `mail.danaco-nexus.pl` |
| 2 | DNS, DKIM, PTR | `dig -x` zwraca nazwę HELO; testy SPF/DKIM/DMARC zdane |
| 3 | sprawdzenie dostarczalności (sekcja „Rozgrzewanie domeny i adresu”, tygodnie 1–2) | wszystkie cele: Odebrane, nie Spam |
| 4 | włączenie modułu w Nexusie (`NEXUS_SKRZYNKI_*`, klucz API w pliku 0600) dla kont testowych | skrzynka testowa obsługiwana przez uzgodnienie |
| 5 | monitoring (listy blokujące, raporty DMARC, alarmy) | alarm testowy dochodzi do właściciela |
| 6 | pilotaż 5–10 kont | sekcja „Rozgrzewanie domeny i adresu”, tygodnie 3–4 |
| 7 | zaostrzenie polityk | DMARC `quarantine`, potem `reject`, MTA-STS `enforce` |
| 8 | otwarcie dla kont z opłaconym planem (ustawienie `NEXUS_SKRZYNKI_KONTA` usunięte: skrzynki zakłada Nexus Home) | sekcja „Rozgrzewanie domeny i adresu”, tygodnie 6–8 |

## 8. Ryzyka

- Reputacja adresu IP serwera współdzielonego z aplikacją: jeden incydent nadużycia wpływa na całą domenę.
- Brak zapasowego MX: awaria serwera oznacza kolejkowanie poczty u nadawców (zwykle do kilku dni).
- Dostarczalność do polskich dostawców bez pętli zwrotnych jest sprawdzana ręcznie.
- Zakres prawny (sekcja „Procedura przy wpisie na listę blokującą i obowiązki operatora”) czeka na opinię radcy; stanowisko właściciela obowiązuje do tego czasu.
- Wycofanie: jeśli koszt operacyjny przewyższy wartość, uczciwą alternatywą jest skrzynka u zewnętrznego dostawcy
  wpinana w moduł Poczta jako zwykłe konto IMAP/SMTP — bez zmian w logice modułu (sekcja „Zasada”).

## 9. Serwer jest pośrednikiem, nie gospodarzem korespondencji

Rozstrzygnięcie właściciela, wiążące dla całego wdrożenia: **Nexus dostarcza użytkownikowi narzędzie i przestrzeń,
a nie prowadzi jego korespondencji.**

| Czego serwer nie robi | Jak sprawdzić |
|---|---|
| nie kopiuje treści wiadomości do bazy Nexusa | tabela skrzynek nie ma kolumny z treścią |
| nie indeksuje treści do wyszukiwania po stronie serwera | brak kolekcji bazy wektorowej zasilanej pocztą |
| nie analizuje treści do celów własnych (statystyki, uczenie, profilowanie) | brak zadań wsadowych czytających skrzynki |
| nie czyta wiadomości w tle, bez polecenia | `mail_*` wywoływane tylko z przebiegu w sesji użytkownika |
| nie przechowuje dzienników dłużej niż 30 dni | jednostka `danaco-mail-logs-cleanup` czyści dzienniki starsze niż 30 dni |

Co serwer robi: przyjmuje i wysyła pocztę, filtruje spam przychodzący w locie (bez zapisu treści), liczy zajętość
skrzynki w bajtach i stosuje zabezpieczenia protokołu (adresaci jednej wiadomości, rozmiar), nie po treści.

Konsekwencje dla dokumentów w Nexus Home: regulamin wskazuje Użytkownika jako administratora treści korespondencji,
a Danaco jako podmiot przetwarzający (powierzenie z art. 28 RODO), oraz zawiera zdanie o braku dostępu do treści w
celach innych niż dostarczenie usługi — to musi być prawdą wobec tabeli wyżej. Polityka prywatności opisuje osobno
treść korespondencji (powierzoną) i dane o transmisji z dzienników (nasze, retencja 30 dni).

Gwarancje wynikające ze stanowiska właściciela są wymaganiem projektowym: ochrona przed dostępem osób trzecich,
30 dni po zakończeniu usługi (brak opłaty; model wstrzymania z sekcji „Cykl życia skrzynki a subskrypcja” jest historyczny) i natychmiastowe skasowanie przy usunięciu konta.
