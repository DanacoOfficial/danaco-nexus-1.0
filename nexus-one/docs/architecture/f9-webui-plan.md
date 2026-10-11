# F9 — widoki WebUI: plan

Zasada (ADR-0002, ADR-0026): tam, gdzie Chromium ma dojrzałą stronę wewnętrzną, Nexus One ją zachowuje
(dostępność, testy, polityki), a zmienia motyw (mikser kolorów z tokenów DS) i teksty; własne strony
Lit+DS powstają tylko dla funkcji Nexus.

| Widok | Realizacja | Stan |
|---|---|---|
| Start (pierwsze uruchomienie) | własna strona `chrome://nexus-welcome` (logowanie kontem Nexus, wybór rodzaju profilu — tylko z profilu osobistego) | gotowe; otwierana przy pierwszym uruchomieniu (`startup_tab_provider.cc`, łatka 040), gdy preferencje instalatora nie podają własnych kart |
| New Tab | własna strona `chrome://nexus-newtab` pod `chrome://newtab` (wyszukiwarka, skróty, Workspaces, kolekcje), ADR-0030 | gotowe |
| Home | = New Tab (`homepage_is_newtabpage`) | — |
| Settings | upstream `chrome://settings` + strona `chrome://nexus-settings` (konto, rodzaj profilu, motyw ciemny, odnośnik do ustawień przeglądarki) | gotowe; wpis „Nexus settings” pod „Ustawieniami” w menu aplikacji (`IDC_SHOW_NEXUS_SETTINGS`, łatka 040) |
| Profile | upstream wybór profilu + rodzaj profilu (ADR-0028) wybierany na stronie powitalnej, pokazywany w ustawieniach Nexus | gotowe |
| Accounts | konto prowadzi Nexus Home (`/portal/konto`, ADR-0051); w Settings przycisk logowania i wylogowania | w przeglądarce: logowanie i wylogowanie; zarządzanie kontem w Home |
| Copilot | panel boczny asystenta (rozmowy Nexusa, ADR-0043) | kod gotowy; wygląd niezweryfikowany zrzutem (bramka F9) |
| Cloud | panel boczny na API plików Nexusa (ADR-0041) | kod gotowy; wygląd niezweryfikowany zrzutem (bramka F9) |
| Downloads | upstream `chrome://downloads`; „Zapisz w Cloud” w panelu Cloud (ADR-0032) | gotowe |
| Passwords | upstream Menedżer haseł (sync Nexus, passkeys) | gotowe (upstream) |
| History | upstream `chrome://history` + panel boczny | gotowe (upstream) |
| Bookmarks | upstream `chrome://bookmarks` + panel boczny | gotowe (upstream) |
| Collections | panel boczny Kolekcje | gotowe |
| Extensions | upstream `chrome://extensions` (MV3, CWS) | gotowe (upstream) |
| Workspaces | sekcja w panelu Kolekcji + New Tab | gotowe |

Wymagania wspólne: klawiatura, ARIA, stany pusty/ładowanie/błąd, pl+en przez GRIT, testy UI z axe bez
naruszeń serious/critical.
