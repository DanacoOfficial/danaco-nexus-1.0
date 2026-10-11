# F9 — widoki WebUI: plan

Zasada (ADR-0002, ADR-0026): tam, gdzie Chromium ma dojrzałą stronę wewnętrzną, Nexus One ją zachowuje
(dostępność, testy, polityki), a zmienia motyw (mikser kolorów z tokenów DS) i teksty; własne strony
Lit+DS powstają tylko dla funkcji Nexus.

| Widok | Realizacja | Stan |
|---|---|---|
| Start (pierwsze uruchomienie) | własna strona `chrome://nexus-welcome` (logowanie kontem Nexus, wybór rodzaju profilu — tylko z profilu osobistego) | gotowe; otwierana przy pierwszym uruchomieniu (`startup_tab_provider.cc`, łatka 040), gdy preferencje instalatora nie podają własnych kart |
| New Tab | własna strona `chrome://nexus-newtab` pod `chrome://newtab` (wyszukiwarka, skróty, Workspaces, kolekcje), ADR-0030 | gotowe |
| Home | = New Tab (`homepage_is_newtabpage`) | — |
| Settings | upstream `chrome://settings` + strona `chrome://nexus-settings` (konto, rodzaj profilu, plan i kredyty, Sync, asystent, układ okna, motyw ciemny, ochrona, przeglądarka domyślna, język, wersja i aktualizacje, odnośnik do ustawień przeglądarki) | kod i wygląd gotowe (zrzuty z podglądu, ADR-0053); wpis „Nexus settings” pod „Ustawieniami” w menu aplikacji (`IDC_SHOW_NEXUS_SETTINGS`, łatka 040) |
| Profile | upstream wybór profilu + rodzaj profilu (ADR-0028) wybierany na stronie powitalnej, pokazywany w ustawieniach Nexus | gotowe |
| Accounts | konto prowadzi Nexus Home (`/portal/konto`, ADR-0051); w Settings przycisk logowania i wylogowania | w przeglądarce: logowanie i wylogowanie; zarządzanie kontem w Home |
| Asystent Nexus | panel boczny asystenta (rozmowy Nexusa, ADR-0043; PDF i pliki jako załączniki, akcje do Nexusa) | kod i wygląd gotowe (zrzuty z podglądu) |
| Cloud | panel boczny na API plików Nexusa (ADR-0041) | kod i wygląd gotowe (zrzuty z podglądu) |
| Downloads | upstream `chrome://downloads`; „Zapisz w Cloud” w panelu Cloud (ADR-0032) | upstream z motywem (pytanie P-K1 w PRD §7.1) |
| Passwords | upstream Menedżer haseł (sync Nexus, passkeys) | upstream z motywem (pytanie P-K1 w PRD §7.1) |
| History | upstream `chrome://history` + własny panel boczny (ADR-0053) | panel: kod i wygląd gotowe; strona `chrome://history` upstream z motywem (pytanie P-K1 w PRD §7.1) |
| Bookmarks | upstream `chrome://bookmarks` + panel boczny Chromium | upstream z motywem (pytanie P-K1 w PRD §7.1) |
| Collections | panel boczny Kolekcje i Notatki (ADR-0053) | kod i wygląd gotowe (zrzuty z podglądu) |
| Extensions | upstream `chrome://extensions` (MV3, CWS) | upstream z motywem (pytanie P-K1 w PRD §7.1) |
| Workspaces | sekcja w panelu Kolekcji + New Tab | gotowe |
| Ostrzeżenie ochrony | własna strona `chrome://protection-warning` (`nexus://protection-warning`): wróć, przejdź mimo to, zgłoś błąd (ADR-0044, ADR-0053) | kod i wygląd gotowe; nieskompilowane |

Wymagania wspólne: klawiatura, ARIA, stany pusty/ładowanie/błąd, pl+en przez GRIT, testy UI z axe bez
naruszeń serious/critical.
