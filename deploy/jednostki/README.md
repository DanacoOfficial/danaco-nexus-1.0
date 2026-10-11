# Jednostki systemd procesów Nexusa

## Cel

Odwołanie do szablonów jednostek procesów pomocniczych Nexusa (`media`, powiadomienia, alarmy). Szablony nie leżą
w tym repozytorium: jedynym źródłem jednostek serwera jest platforma (`platforma/jednostki/szablony` w repozytorium
głównym), a renderer, plik wartości serwera i `danaco-nexus.target` należą do niej.

## Kto korzysta

Administrator serwera, `deploy/instalacja.sh` (renderuje jednostki platformy) oraz hak wydań
`deploy/wydania/aplikacja.sh`, który odmawia promocji, gdy jednostek procesów nie ma w systemie.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |

Szablony procesów w platformie:

| Szablon w `platforma/jednostki/szablony` | Proces |
|---|---|
| `danaco-nexus-media.service.szablon`, `danaco-nexus-media-przedsionek.service.szablon` | `nexus.proces_media`: zadania modułów twórczych z `module_jobs` (metryki 8962, przedsionek 8972) |
| `danaco-nexus-powiadomienia.service.szablon`, `danaco-nexus-powiadomienia-przedsionek.service.szablon` | `nexus.proces_powiadomien`: nasłuch Valkey i wysyłka push, jedna instancja naraz (metryki 8963, przedsionek 8973) |
| `danaco-nexus-alarmy.service.szablon`, `danaco-nexus-alarmy.timer.szablon` | `nexus-cli alarmy` co dwie minuty, `OnFailure=danaco-powiadom@%n.service` |

Opis reguł alarmowych: [`dokumentacja/eksploatacja/ALARMY.md`](../../dokumentacja/eksploatacja/ALARMY.md).

## Sprzątanie

Katalog zawiera wyłącznie to odwołanie. Szablonów tu się nie dodaje; nowy proces dostaje szablon w platformie.
