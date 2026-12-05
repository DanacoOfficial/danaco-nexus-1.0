<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0027-observability.md -->
<!-- Responsibility:   Documents 0027-observability.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0027: Obserwowalność — metryki, logi i ślady

Status: przyjęta (2026-09-30)

## Kontekst

Zlecenie wymaga Prometheus/Grafana z alertami, Loki i OpenTelemetry w usługach, przy zasadzie: logi i dane
telemetryczne bez treści wiadomości i danych osobowych. Usługi Node (NestJS) są modułami ESM, ale
Express i Nest są pakietami CommonJS.

## Rozważone warianty

| Wariant | Za | Przeciw |
|---|---|---|
| Automatyczna instrumentacja całego ekosystemu (`auto-instrumentations-node`) | zero kodu | dziesiątki pakietów w obrazie, instrumentacje, których nie używamy, trudna kontrola nad danymi w spanach |
| Instrumentacja ręczna w kodzie | pełna kontrola | kod domenowy przeplatany telemetrią, łatwo pominąć ścieżkę |
| **Wybrane instrumentacje ładowane przed aplikacją** (`node --import ./dist/telemetry.js`) | tylko HTTP, Express, PostgreSQL, ioredis; kod aplikacji bez zmian; wyłączone bez `OTEL_EXPORTER_OTLP_ENDPOINT` | trzeba pamiętać o fladze `--import` w obrazie |

## Decyzja

1. **Ślady**: moduł `telemetry.ts` w każdej usłudze Node (control-plane, admin-api, assistant)
   uruchamia `NodeSDK` z eksporterem OTLP/HTTP i instrumentacjami HTTP, Express oraz — gdzie są —
   PostgreSQL i ioredis; żądania `/health*` są pomijane. Moduł ładuje się flagą `--import` przed
   aplikacją, więc biblioteki CommonJS są instrumentowane bez hooka ESM (`module.register` jest w Node 26
   przestarzałe). Bez `OTEL_EXPORTER_OTLP_ENDPOINT` moduł niczego nie ładuje. Standardowe zmienne `OTEL_*`
   sterują nazwą usługi, próbkowaniem i eksporterem.
2. **Zawartość spanów**: trasy, metody, kody statusu, czasy, zapytania SQL bez parametrów (domyślne
   zachowanie instrumentacji `pg`); nigdy ciała żądań ani treść poczty.
3. **Zaplecze**: Tempo (ślady, 7 dni), Loki przez Alloy (logi JSON kontenerów), Prometheus z blackbox
   (zdrowie, powitanie SMTP, certyfikaty) i regułami alertów, Grafana z datasource i pulpitem jako kod —
   nakładka `compose.observability.yaml` (ADR-0026).

## Konsekwencje

- Śledzenie żądania przechodzi przez BFF prowadzi do control-plane/admin-api prowadzi do PostgreSQL w jednym
  śladzie (propagacja W3C Trace Context przez instrumentację HTTP).
- Aplikacje Next.js (BFF) nie mają jeszcze własnego eksportu śladów; ich żądania do usług widać po
  stronie usług.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
