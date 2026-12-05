<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/funnel/log-decisions.md -->
<!-- Responsibility:   Documents log-decisions.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Dziennik decyzji lejka

Zasady prowadzenia: [principle-ratings.md](principle-ratings.md). Wiersz dopisujemy **przed** wdrożeniem
zmiany — z hipotezą, wskaźnikiem i progiem. Wynik i decyzję uzupełniamy po upływie czasu
trwania. Wierszy nie usuwamy; zmiana planu to nowy wiersz z odwołaniem do poprzedniego.

Dni planu liczymy od 28.09.2026 (data planu naprawczego lejka). Tygodnie podajemy w zapisie
ISO (2026-W43 to tydzień 19–25 października 2026). Tydzień wdrożenia w kalendarzu jest
**planowany**; rzeczywistą datę wpisujemy w kolumnie „Data” w dniu wdrożenia na production.

## Szablon wiersza

| Nr | Data | Zmiana (zadanie) | Etap lejka | Hipoteza | Wskaźnik | Próg decyzji | Czas trwania | Wynik | Decyzja |
|---|---|---|---|---|---|---|---|---|---|
| numer | RRRR-MM-DD (wdrożenie) | co zmieniamy, zadanie planu | jeden z etapów tabeli lejka | co ma się stać i dlaczego | liczba z definicją i źródłem | wartość i liczebność, przy której utrzymujemy albo cofamy | kohorta przed / po | liczba (n = …) | utrzymać / cofnąć / przeprojektować, kto i kiedy |

## Wpisy

| Nr | Data | Zmiana (zadanie) | Etap lejka | Hipoteza | Wskaźnik | Próg decyzji | Czas trwania | Wynik | Decyzja |
|---|---|---|---|---|---|---|---|---|---|
| wpis 1 | planowane tygodnie 43 i 44 roku 2026 (fala 3, dni 18–30), po co najmniej 7 dniach zapisu zdarzeń lejka | Rejestracja z każdego wezwania zakupu i z ekranu logowania, jedno logowanie i powrót do kasy | konto stałe (rejestracja) | Nowe osoby porzucają zakup, bo ekran logowania nie prowadzi do rejestracji, a dwa logowania i trzykrotne podawanie adresu zwiększają porzucenia (strategia, hipotezy 1 i 3 — jedna zmiana etapu rejestracji) | odsetek wejść na adres rejestracji z parametrem planu (agregaty dziennika dostępu), po których w 30 min powstaje konto (zdarzenie rejestracji); mediana czasu rejestracja prowadzi do pierwsze zadanie; odsetek rejestracji z otwartą kasą w 7 dni | utrzymać przy ≥ 30% (n ≥ 50 wejść), medianie < 10 min i odsetku otwartych kas ≥ 1,3 × bazowej (n ≥ 30 rejestracji); poniżej 20% — przeprojektować krok rejestracji (formularz w oknie kasy) i 5 wywiadów | kohorta bazowa: zdarzenia z co najmniej 7 dni przed wdrożeniem; kohorta po: 4 tygodnie | — | — (zmiana obowiązkowa, warunek kontroli 5: wdrażana bez czekania na liczebność kohorty bazowej) |
| wpis 2 | planowane 2026-W48 (fala 6, dni 52–70), nie w tym samym tygodniu co wpis 1 i bez kampanii w czasie trwania | Pierwszy ekran strony produktu — „Wypróbuj bez rejestracji” jako główne wezwanie, zdanie o adresacie, filmy na telefonie na żądanie | wejście | Główny przycisk instalacji i 5 MB przed pierwszą interakcją odciągają od najkrótszej drogi do wyniku; bez adresata gość nie rozpoznaje, że produkt jest dla niego (strategia, hipoteza 5) | odsetek unikalnych odwiedzających strony produktu (bez botów i ruchu wewnętrznego), którzy w tej samej wizycie wchodzą na /wyprobuj (agregaty dziennika dostępu) i wykonują pierwsze działanie (zdarzenie pierwszego działania) | utrzymać przy wzroście ≥ 1,3 × przy n ≥ 500 odwiedzających w kohorcie (przy mniejszym ruchu przedłużyć); gdy rejestracje spadną o > 20% — instalacja wraca jako drugie wezwanie; do tego 5 wywiadów (test pięciu sekund) | kohorty 2–4 tygodnie przed i po | — | — |
| wpis 3 | planowane razem z wejściem w życie dokumentów 1.4 (włączenie `DANACO_NEXUS_1_PORTAL_CONSENT_TERMS=1`), nie w tygodniu wpis 1 ani wpis 2 | Pole akceptacji regulaminu w formularzu rejestracji, zdanie o polityce prywatności i „co dalej” (błąd przy polu, zapis w rejestrze zgód) | konto stałe (rejestracja) | Wymóg zaznaczenia pola nie zmniejsza wyraźnie liczby ukończonych rejestracji, a zdanie „co dalej” (bez karty przy rejestracji) usuwa obawę przed płatnością | odsetek otwarć formularza rejestracji zakończonych kontem (zdarzenia lejka: widok rejestracji prowadzi do rejestracja), bez kont testowych; udział nowych kont z wpisem w `portal_zgody` | utrzymać przy spadku ukończonych rejestracji ≤ 10% względnie i 100% nowych kont z zapisem zgody; spadek > 20% — przegląd brzmienia z prawnikiem | kohorty 2 tygodnie przed i po | — | — (zmiana obowiązkowa — minimum prawne, kontrola 8) |

## Kalendarz eksperymentów planu lejka

Kolejność startu wynika z zasady „jedna zmiana na etap lejka na tydzień”. Hipotezy, wskaźniki
i progi są w rozdz. 7 planu naprawczego lejka; przed wdrożeniem każdej pozycji przepisujemy je
do tabeli „Wpisy” jako nowy wiersz. Tygodnie są wstępne i przesuwają się razem z falami.

| Zadanie | Fala (dni) | Etap lejka | Warunek startu pomiaru | Wstępny tydzień wdrożenia | Uwagi |
|---|---|---|---|---|---|
| Ekran planów i kasa | 1 (3–12) | zakup | zapis zdarzeń lejka (zdarzenia plany_obejrzane, kasa_otwarta) | 2026-W41 | zmiana tania, wdrażana niezależnie od wyniku; ocena orientacyjna |
| Przejście z okresu próbnego do pierwszej płatności | 2 (10–20) | okres próbny prowadzi do pierwsza płatność | pierwsza próba z kartą | 2026-W42 | 3 miesiące od pierwszej próby z kartą |
| Rejestracja z wezwania zakupu | 3 (18–30) | konto stałe | 7 dni zdarzeń lejka | tygodnie 43 i 44 roku 2026 | wpis wpis 1 |
| Okres próbny przed pierwszą płatnością | 3 (18–30) | zakup (okres próbny) prowadzi do pierwsza płatność | zapis zdarzeń lejka | 2026-W44 | inny etap niż rejestracja z wezwania zakupu — może iść w tym samym tygodniu |
| Druga zmiana etapu konta stałego | 5 (38–55) | konto stałe | zapis zdarzeń lejka i pierwsze działanie | 2026-W46 | ten sam etap co rejestracja z wezwania zakupu — nie wcześniej niż po 4 tygodniach kohorty po niej |
| Pierwsza zmiana aktywacji | 5 (38–55) | aktywacja | zapis zdarzeń lejka i pierwsze działanie | 2026-W46 | |
| Metody płatności | 5 (38–55) | zakup i rozszerzenie | włączenie metod płatności | 2026-W47 | 8 tygodni od włączenia |
| Zgłoszenia po zakupie | 6 (52–70) | zakup i retencja | zapis zdarzeń lejka | 2026-W47 | ocena zgłoszeń po 8 tygodniach |
| Druga zmiana aktywacji | 6 (52–70) | aktywacja | zapis zdarzeń lejka | 2026-W48 | ten sam etap co pierwsza zmiana aktywacji — tydzień później |
| Pierwszy ekran strony produktu | 6 (52–70) | wejście | zapis zdarzeń lejka, pierwsze działanie, agregaty | 2026-W48 | wpis wpis 2; bez kampanii w czasie trwania |
| Wejście segmentu firm | 6 (52–70) | wejście (segment firm) | wywiady 2 tygodnie | 2026-W49 | ten sam etap co pierwszy ekran strony produktu — tydzień później |
| Ponowne włączenie Grupy | 7 (65–80) | zakup i rozszerzenie | ponowne włączenie Grupy | 2026-W50 | |
| Rozszerzenie | 8 (78–90) | rozszerzenie | zapis zdarzeń lejka | 2026-W51 | |
| Zakup i retencja po ponownym włączeniu Grupy | 8 (78–90) | zakup i retencja | ponowne włączenie Grupy | 2026-W52 | |
| Firmy, polecenia, model wejścia | 9 (88–120) | firmy, polecenia, model wejścia | decyzje właściciela o modelu wejścia | 2027 | poza horyzontem 90 dni |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
