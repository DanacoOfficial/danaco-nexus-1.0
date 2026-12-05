<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/funnel/principle-ratings.md -->
<!-- Responsibility:   Documents principle-ratings.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Zasada oceny zmian w lejku przy małym ruchu

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Dotyczy** | każdej zmiany w lejku sprzedażowym: wejście, pokaz, aktywacja, konto stałe, próba albo zakup, pierwsza płatność, utrzymanie, rozszerzenie |
| **Źródło** | plan naprawczy lejka z 28.09.2026, zasada oceny eksperymentów (rozdz. 5 pkt 8 i rozdz. 7 planu) |
| **Dziennik** | [log-decisions.md](log-decisions.md) |
| **Status** | obowiązuje od zatwierdzenia przez właściciela; osoba prowadząca przegląd — czeka na decyzję właściciela |

## 1. Dlaczego nie testy A/B

Ruch jest dziś znikomy: w dzienniku dostępu z dnia audytu (28.09.2026) przez 4 godziny
było 9 różnych adresów, a od 20 września nikt spoza firmy nie założył konta ani nie
zapłacił. Test A/B, który rozstrzygałby różnice rzędu kilku punktów procentowych,
potrzebowałby od około 963 do 21 109 osób na wariant. Przy takim ruchu trwałby miesiące
albo lata, a jego wynik i tak mieszałby się z innymi zmianami.

Zamiast testów równoległych porównujemy więc **kohorty tygodniowe przed zmianą i po niej**,
wprowadzając zmiany pojedynczo i z progiem zapisanym z góry.

## 2. Zasada

1. **Jedna zmiana na etap lejka na tydzień.** W tym samym etapie nie wdrażamy dwóch zmian
   w jednym tygodniu — inaczej nie da się powiedzieć, która z nich zadziałała. Zmiany
   w różnych etapach mogą iść w tym samym tygodniu.
2. **Kohorty tygodniowe przed i po.** Wynik zmiany to różnica między kohortą tygodniową
   (albo kilkutygodniową) sprzed wdrożenia a kohortą po nim, liczona tym samym wskaźnikiem.
3. **Próg przed wdrożeniem.** Hipoteza, wskaźnik, próg decyzji i czas trwania trafiają do
   dziennika **zanim** zmiana wejdzie na production. Progu nie zmieniamy po obejrzeniu
   wyników. Przy małym ruchu wydłużamy czas trwania, a nie obniżamy progu.
4. **Wywiady przy większej zmianie przekazu.** Zmiana nagłówka, obietnicy, opisu oferty
   albo adresata strony — przed wdrożeniem albo w pierwszym tygodniu po nim 5–8 rozmów
   z osobami z grupy docelowej (test pięciu sekund, pytanie „dla kogo to jest”).
5. **Dziennik decyzji.** Każda zmiana ma w [dzienniku](log-decisions.md) wiersz:
   data, zmiana, hipoteza, próg, wynik, decyzja. Wiersz powstaje przed wdrożeniem,
   wynik i decyzja dochodzą po upływie czasu trwania.
6. **Przegląd co tydzień.** Raz w tygodniu przegląd wskaźników z tabeli lejka (rozdz. 8
   planu) i kontroli przed kampanią, wspólny z przeglądem SEO. Po 8 tygodniach danych —
   rekalibracja celów: cele z planu są wzorcami branżowymi albo założeniami i zastępujemy
   je wartościami bazowymi z własnych danych.

## 3. Czego zasada nie wstrzymuje

- **Zmiany obowiązkowe** — warunki kontroli przed kampanią i zgodności z prawem (na przykład
  ekran planów i kasy, przejście z okresu próbnego, rejestracja z wezwania zakupu, okres próbny przed pierwszą płatnością) wdrażamy bez czekania na liczebność kohorty bazowej.
  Ich ocena jest wtedy orientacyjna, ale wpis w dzienniku z progiem powstaje tak samo.
- **Poprawki błędów**, które nie zmieniają przekazu ani drogi użytkownika (literówka,
  niedziałający odsyłacz, błąd serwera). Nie są eksperymentem; nie trafiają do dziennika.
- **Prace SEO bez zwiększania ruchu** (indeksowanie, dane strukturalne, treści) — mają
  własny przegląd; do dziennika trafiają tylko wtedy, gdy zmieniają pierwszy ekran albo
  wezwania do działania.

## 4. Jak liczyć

- **Konta testowe są wykluczone** z każdej kohorty (znacznik kont testowych). Do czasu
  uruchomienia pomiaru po stronie serwera wyniki są orientacyjne, bo konta firmowe i testowe mieszają się z prawdziwymi.
- **Kohorta bazowa** powstaje dopiero po uruchomieniu pomiaru po stronie serwera
  i agregatów dziennika dostępu. Pomiar żadnego eksperymentu nie zaczyna się przed nimi.
- **Mianownik** to wejścia na etap (na przykład wejścia na rejestrację z parametrem planu),
  a nie wszystkie wizyty — inaczej zmiana w innym etapie przesuwa wynik.
- **Okno kampanii.** W czasie trwania eksperymentu na etapie wejścia nie prowadzimy kampanii
  zwiększających ruch; kampania zmienia skład odwiedzających i unieważnia porównanie.
- **Wynik zapisujemy liczbą i liczebnością**: „31% (n = 54)”, nie „wzrosło”.

## 5. Kto decyduje

Przegląd tygodniowy prowadzi i po osiągnięciu progu decyduje (utrzymać, cofnąć, przeprojektować)
**osoba wskazana przez właściciela — czeka na decyzję właściciela**. Rekomendacja planu:
właściciel produktu, we wspólnym przeglądzie z orkiestracją SEO. Do czasu decyzji dziennik
prowadzi koordynator napraw, a decyzje po progach podejmuje właściciel.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
