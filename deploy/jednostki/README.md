# Jednostki systemd procesów Nexusa

## Cel

Odwołanie do szablonów jednostek procesów pomocniczych i replik Nexusa (`media`, powiadomienia, alarmy, porządki,
mowa, indeksowanie, druga replika API, druga instancja procesu roboczego). Szablony nie leżą w tym repozytorium:
jedynym źródłem jednostek serwera jest platforma (`platforma/jednostki/szablony` w repozytorium głównym), a renderer,
plik wartości serwera i `danaco-nexus.target` należą do niej.

## Kto korzysta

Administrator serwera, `deploy/instalacja.sh` (renderuje jednostki platformy) oraz hak wydań
`deploy/wydania/aplikacja.sh`, który odmawia promocji, gdy jednostek procesów nie ma w systemie.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |

Szablony procesów w platformie (porty metryk ustawia `Environment=NEXUS_METRYKI_PORT=` w szablonie):

| Szablon w `platforma/jednostki/szablony` | Proces |
|---|---|
| `danaco-nexus-media.service.szablon`, `danaco-nexus-media-przedsionek.service.szablon` | `nexus.proces_media`: zadania modułów twórczych z `module_jobs` (metryki 8962, przedsionek 8972) |
| `danaco-nexus-powiadomienia.service.szablon`, `danaco-nexus-powiadomienia-przedsionek.service.szablon` | `nexus.proces_powiadomien`: nasłuch Valkey i wysyłka push, jedna instancja naraz (metryki 8963, przedsionek 8973) |
| `danaco-nexus-porzadki.service.szablon` | `nexus.proces_porzadkow`: zdarzenia, tymczasowe katalogi robocze, osierocone pliki i migawki (metryki 8964) |
| `danaco-nexus-mowa.service.szablon` | `nexus.proces_mowy`: STT i TTS na gnieździe uniksowym (metryki 8965) |
| `danaco-nexus-indexer.service.szablon` | `nexus.proces_indeksujacy`: indeksowanie bazy wiedzy na gnieździe uniksowym (metryki 8966) |
| `danaco-nexus-api-replika.service.szablon` | druga replika API na 127.0.0.1:8931 (metryki 8967), poza `Wants=` celu |
| `danaco-nexus-worker-2.service.szablon` | druga instancja procesu roboczego (metryki 8968), poza `Wants=` celu |
| `danaco-nexus-alarmy.service.szablon`, `danaco-nexus-alarmy.timer.szablon` | `nexus-cli alarmy` co dwie minuty, `OnFailure=danaco-powiadom@%n.service` |

Opis reguł alarmowych: [`dokumentacja/eksploatacja/ALARMY.md`](../../dokumentacja/eksploatacja/ALARMY.md), skalowanie:
[`dokumentacja/eksploatacja/SKALOWANIE.md`](../../dokumentacja/eksploatacja/SKALOWANIE.md).

## Sprzątanie

Katalog zawiera wyłącznie to odwołanie. Szablonów tu się nie dodaje; nowy proces dostaje szablon w platformie.
