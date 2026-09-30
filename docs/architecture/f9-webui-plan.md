# F9 — widoki WebUI: plan

Zasada (ADR-0002, ADR-0026): tam, gdzie Chromium ma dojrzałą stronę wewnętrzną, Nexus One ją zachowuje
(dostępność, testy, polityki), a zmienia motyw (mikser kolorów z tokenów DS) i teksty; własne strony
Lit+DS powstają tylko dla funkcji Nexus.

| Widok | Realizacja | Stan |
|---|---|---|
| Start (pierwsze uruchomienie) | własna strona `chrome://nexus-welcome` (logowanie kontem Nexus, wybór rodzaju profilu — tylko z profilu osobistego) | gotowe; otwierana przy pierwszym uruchomieniu (`startup_tab_provider.cc`, łatka 040), gdy preferencje instalatora nie podają własnych kart |
| New Tab | własna strona `chrome://nexus-newtab` pod `chrome://newtab` (wyszukiwarka, skróty, Workspaces, kolekcje), ADR-0030 | gotowe |
| Home | = New Tab (`homepage_is_newtabpage`) | — |
| Settings | upstream `chrome://settings` + sekcja Nexus (konto, motyw, profil) | do zrobienia |
| Profile | upstream wybór profilu + rodzaj profilu (ADR-0028) | do zrobienia |
| Accounts | portal Nexus Account (`my.<domena>`) otwierany z Settings | gotowe (F4) |
| Copilot | panel boczny asystenta | gotowe |
| Cloud | panel boczny Cloud + portal | gotowe |
| Downloads | upstream `chrome://downloads` + akcja „zapisz w Cloud” | do zrobienia |
| Passwords | upstream Menedżer haseł (sync Nexus, passkeys) | gotowe (upstream) |
| History | upstream `chrome://history` + panel boczny | gotowe (upstream) |
| Bookmarks | upstream `chrome://bookmarks` + panel boczny | gotowe (upstream) |
| Collections | panel boczny Kolekcje | gotowe |
| Extensions | upstream `chrome://extensions` (MV3, CWS) | gotowe (upstream) |
| Workspaces | sekcja w panelu Kolekcji + New Tab | częściowo |

Wymagania wspólne: klawiatura, ARIA, stany pusty/ładowanie/błąd, pl+en przez GRIT, testy UI z axe bez
naruszeń serious/critical.
