# Szablony jednostek systemd

## Cel

Szablony jednostek procesów pomocniczych i replik Nexusa: `media`, powiadomienia, alarmy, porządki, mowa, indeksowanie oraz druga replika API i druga instancja procesu roboczego. Są to szablony w składni
renderera platformy (`@ZMIENNA@`, `@?ZMIENNA@wiersz` dla wiersza opcjonalnego); gotowe jednostki powstają
przy instalacji (`deploy/instalacja.sh`, krok renderowania jednostek).

## Kto korzysta

Administrator serwera i `deploy/instalacja.sh`. Jednostki nie są instalowane z samego repozytorium.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `danaco-nexus-media.service.szablon` | proces `media` produkcji: zadania modułów twórczych z `module_jobs`, metryki na porcie 8962 | zespół (git) | tak |
| `danaco-nexus-media-przedsionek.service.szablon` | to samo dla przedsionka, metryki na porcie 8972 | zespół (git) | tak |
| `danaco-nexus-powiadomienia.service.szablon` | proces powiadomień produkcji: nasłuch Valkey i wysyłka push, jedna instancja naraz, metryki 8963 | zespół (git) | tak |
| `danaco-nexus-powiadomienia-przedsionek.service.szablon` | to samo dla przedsionka, metryki 8973 | zespół (git) | tak |
| `danaco-nexus-api-replika.service.szablon` | druga replika API (127.0.0.1:8931), metryki 8967 | zespół (git) | tak |
| `danaco-nexus-worker-2.service.szablon` | druga instancja procesu roboczego, metryki 8968 | zespół (git) | tak |
| `danaco-nexus-porzadki.service.szablon` | proces porządków (zdarzenia, katalogi robocze, osierocone pliki), metryki 8964 | zespół (git) | tak |
| `danaco-nexus-mowa.service.szablon` | proces mowy (STT i TTS) na gnieździe uniksowym, metryki 8965 | zespół (git) | tak |
| `danaco-nexus-indexer.service.szablon` | proces indeksujący bazy wiedzy na gnieździe uniksowym, metryki 8966 | zespół (git) | tak |
| `danaco-nexus-alarmy.service.szablon` | jednorazowa ocena reguł alarmowych (`nexus-cli alarmy`), `OnFailure=danaco-powiadom@%n.service` | zespół (git) | tak |
| `danaco-nexus-alarmy.timer.szablon` | uruchamianie jednostki alarmów co 2 minuty | zespół (git) | tak |

## Do wykonania przy wdrożeniu

Renderer, plik wartości i `danaco-nexus.target` należą do platformy (`$PLATFORMA`), poza tym repozytorium. Przy
pierwszym wdrożeniu trzeba tam:

1. przenieść te szablony do katalogu szablonów platformy (albo wskazać ten katalog rendererowi),
2. dopisać `danaco-nexus-media.service` i `danaco-nexus-powiadomienia.service` do `Wants=` w `danaco-nexus.target`
   (przedsionek analogicznie),
3. dodać `Environment=NEXUS_METRYKI_PORT=8960` do jednostki API i `8961` do procesu roboczego (przedsionek 8970
   i 8971) — bez tego te procesy nie wystawiają metryk,
4. włączyć `danaco-nexus-alarmy.timer`.

Opis reguł alarmowych: [`dokumentacja/eksploatacja/ALARMY.md`](../../dokumentacja/eksploatacja/ALARMY.md).

## Sprzątanie

Szablon nieużywany usuwa się `git rm` razem z wpisem w wykazie. Wyrenderowanych jednostek tu się nie zostawia.
