---
seo_tytul: Podłącz pocztę IMAP i kalendarz do Nexusa – Danaco Nexus
seo_opis: Hasło aplikacji zamiast hasła do konta, adresy serwerów IMAP i SMTP, miejsce na pocztę, odpowiedzi do zatwierdzenia i kalendarz w telefonie.
zajawka: Co przygotować przed podłączeniem skrzynki: hasło aplikacji i dane serwerów. Ile miejsca zajmie poczta i jak działa kalendarz w telefonie.
znaczniki: poczta, kalendarz, IMAP
autor: Dariusz Naharnowicz
opublikowano: 2026-09-21
zmieniono: 2026-10-01
---
<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-api/content/portal/content-knowledge/07-poczta-i-kalendarz.md -->
<!-- Responsibility:   Documents 07-poczta-i-kalendarz.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Jak podłączyć pocztę i kalendarz

Nexus czyta Twoją dotychczasową skrzynkę, a nie zakłada nowej. Skrzynka `@nexus.mail.pl`, którą masz od rejestracji w Nexus Home, jest dla niego zwykłym kontem IMAP i SMTP: podłączasz ją tak samo jak każdą inną. Przed podłączeniem warto
przygotować dwie rzeczy: dane serwerów od swojego dostawcy i osobne hasło do aplikacji.
Poniżej to, co rozstrzyga o powodzeniu, i to, po co warto sięgnąć zaraz potem. Przyciski i ekrany
modułów opisuje dokumentacja [modułów Poczta i Kalendarz](/portal/dokumentacja/poczta-i-kalendarz).

## Hasło do aplikacji zamiast hasła do konta

Więksi dostawcy poczty nie wpuszczają programów zewnętrznych na zwykłe hasło. Zamiast
niego generuje się osobne hasło do aplikacji, w ustawieniach bezpieczeństwa konta
pocztowego. Jest ono odwoływalne pojedynczo, więc odcięcie Nexusa nie rusza Twojego
logowania do poczty.

Nexus zapisuje to hasło na serwerze, w pliku dostępnym tylko dla usługi Nexusa, i nigdy nie odsyła go do przeglądarki.

## Adresy serwerów

Przy popularnych dostawcach adresy i porty uzupełniają się automatycznie po podaniu adresu pocztowego.
Przy skrzynce firmowej weź je od administratora albo z pomocy hostingu: osobno serwer
odbioru i osobno serwer wysyłki, każdy z numerem portu i rodzajem szyfrowania.

Połączenie sprawdza się przed zapisaniem konta. Ten jeden krok oszczędza szukania przyczyny
w wiadomościach, które nie wychodzą.

## Ile miejsca zajmie poczta

Podłączona skrzynka zostaje u Twojego dostawcy. Nexus czyta wiadomości z jego serwera
i nie robi ich kopii, więc poczta nie zajmuje miejsca na Twoim koncie, bez względu na liczbę
i wielkość skrzynek. Miejsce zajmują dopiero załączniki, które na Twoją prośbę Nexus
pobierze do rozmowy: zapisują się wtedy jako pliki konta.

## Odpowiedzi, które wysyłasz Ty

Nexus czyta wątek, przygotowuje odpowiedź i zatrzymuje się przed wysłaniem. Przycisk
naciskasz osobiście. Tej granicy nie da się wyłączyć ustawieniem.

Korzystaj z niej inaczej niż przy zwykłym czacie: poproś o odpowiedź razem z uzasadnieniem
stanowiska, przeczytaj jedno i drugie, a potem wyślij albo popraw.

## Kalendarz i chmura osobista

Kalendarz stoi na chmurze osobistej, a terminy widzisz i dodajesz w module Kalendarz.
W planach Professional i Ultra AI pokaże je także systemowa aplikacja kalendarza
w telefonie. Podłączasz ją protokołem CalDAV do własnego konta w chmurze: adres i nazwę
użytkownika podaje moduł Kalendarz pod ikoną synchronizacji z telefonem, a hasłem jest hasło
aplikacji utworzone w chmurze (Ustawienia prowadzi do Bezpieczeństwo), nie hasło do Nexusa.

Usunięcie wydarzenia również czeka na Twoje zatwierdzenie. Dodanie i przesunięcie spotkania
Nexus wprowadza od razu, bez szkicu. Gdy poprosisz o ułożenie planu przyciskiem „Zaplanuj
z Nexusem”, najpierw przejrzy Twoje terminy, żeby nie nakładać nowych spotkań na istniejące.

## Praca, która się opłaca po podłączeniu

- **Przegląd skrzynki** – „Streść wiadomości z ostatniej doby i zaznacz te, które wymagają
  odpowiedzi dzisiaj”.
- **Termin z wątku** – „Załóż spotkanie z terminem z tej korespondencji i dopisz adres
  z podpisu”.
- **Odpowiedź z załącznikiem** – „Odpowiedz na to zapytanie i dołącz cennik z modułu Pliki”.

## Od czego zacząć

Przygotuj hasło do aplikacji i dane serwerów, a potem przejdź przez ekran podłączenia
w module Poczta. Nie masz jeszcze konta? [Załóż konto Nexus Home](/api/auth/home/create-account). Zaraz po podłączeniu skrzynki poproś o streszczenie nieprzeczytanych
wiadomości – zobaczysz przygotowaną odpowiedź, zanim cokolwiek wyślesz.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
