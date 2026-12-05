<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Alarmy progowe

## Cel

Opis reguł alarmowych Nexusa: co jest oceniane, jakie są progi, jak alarm dociera do właściciela i jak go wyciszyć lub
zmienić. Alarmy oceniają stan systemu z bazy i metryk; nie zastępują dziennika ani przeglądu incydentów
([INCYDENTY.md](INCYDENTY.md)).

## Kto korzysta

Administrator serwera. Instalacja jednostek i timera należy do niego — repozytorium dostarcza tylko szablony,
a szablony alarmów (`danaco-nexus-alerts.service` i `.timer`) leżą w `platforma/jednostki/szablony/` w `main` tego
repozytorium (renderuje je `platforma/jednostki/renderuj.py`, instaluje `nexus/deploy/instalacja.sh`). Alarmy o awariach idą na adres `support@danaco-nexus.pl` (decyzja
właściciela 48), ustawiany w `$NEXUS_HOST_CONFIG_DIR/powiadom.env`.

## Jak to działa

1. Timer `danaco-nexus-alerts.timer` co 2 minuty uruchamia jednostkę `danaco-nexus-alerts.service` (jednorazową).
2. Jednostka wykonuje `deploy/nexus-cli.sh alerts`, czyli `nexus-cli alerts`: zbiera jedną migawkę stanu
   (`backend/nexus/metryki.py`), ocenia wszystkie reguły (`backend/nexus/alerts.py`) i wypisuje wiersz na regułę
   z wartością i progiem.
3. Przy choć jednym aktywnym alarmie polecenie kończy się kodem 1. Jednostka ma
   `OnFailure=danaco-notify@%n.service`, więc Danaco Official dostaje e-mail tą samą drogą co przy upadku usługi,
   z dziennikiem jednostki (wierszami reguł), a dziennik dostaje wpis `journalctl -t danaco-notify`.
4. `danaco-notify` wysyła najwyżej jeden e-mail na godzinę na jednostkę, więc trwający alarm nie zalewa skrzynki.
   Dawny cel `danaco-powiadom@` jest wycofany (`platforma/kontrole/POWIADOMIENIA.md`).

Alarm o niedostępnej usłudze ma dojść w mniej niż pięć minut od awarii (kryterium 3.3 Roadmapy): timer 2 minuty
plus czas oceny mieści się w tym limicie.

## Reguły i progi

| Reguła | Alarm, gdy | Próg (zmienna środowiskowa) |
|---|---|---|
| głębokość kolejki | liczba przebiegów w kolejce przekracza próg | 20 (`NEXUS_ALARM_KOLEJKA_GLEBOKOSC`) |
| wiek najstarszego zadania | najstarszy przebieg czeka dłużej niż próg | 300 s (`NEXUS_ALARM_KOLEJKA_WIEK_S`) |
| zadania modułów bez procesu media | najstarsze zadanie z `module_jobs` czeka dłużej niż próg | 300 s (ta sama zmienna co wyżej) |
| udział przebiegów z błędem | w ostatniej godzinie zakończono co najmniej 5 przebiegów, a udział awarii przekracza próg | 30% (`NEXUS_ALARM_UDZIAL_BLEDOW`) |
| usługa pomocnicza | którakolwiek z usług pomocniczych (PostgreSQL, Valkey, Qdrant) nie odpowiada | brak progu |
| limit konta Claude | odczytany nie dawniej niż 6 godzin temu limit któregoś okna osiągnął próg | 90% (`NEXUS_ALARM_LIMIT_KONTA`) |
| utrata sesji CLI | w ostatniej godzinie był choć jeden przebieg bez wznowionej sesji CLI (`runs.utrata_sesji`) | 0 |
| kolejka zadań martwych | w ostatniej dobie przebieg wyczerpał ponowienia po błędzie przejściowym (`runs.martwe_at`); wyciszenie: `nexus-cli kolejka --ponow <id>` albo zbadanie przyczyny | 0 |

Nazwy zmiennych wynikają z pól `alarm_*` w `backend/nexus/config.py`; wartość ustawia się w pliku środowiska etapu.

## Metryki

Każdy proces wystawia własne metryki Prometheus pod `/metrics` na `NEXUS_METRYKI_ADRES:NEXUS_METRYKI_PORT`
(port 0 wyłącza). Porty wewnętrzne production: API 8960, proces roboczy 8961, `media` 8962, powiadomienia 8963;
w stagingu o 10 wyżej. Nasłuch tylko na `127.0.0.1`. Wskaźniki poziomu usługi (ARCHITEKTURA-DOCELOWA, sekcja „Poziomy usługi”):
`nexus_pierwszy_znak_sekundy{tryb}` (czas od utworzenia przebiegu do pierwszego fragmentu odpowiedzi) i
`nexus_opoznienie_zdarzenia_sekundy` (od zapisu zdarzenia do wysłania w strumieniu SSE; zaległości po wznowieniu
nie są liczone) — obie z procesu API; alarmów na nich nie ma, służą do planowania zdolności.

## Wyciszanie i zmiana

- Przejściowe wyciszenie: `systemctl stop danaco-nexus-alerts.timer` (przywrócenie: `start`).
- Trwała zmiana progu: zmienna w pliku środowiska etapu i restart nie jest potrzebny — każde uruchomienie
  jednostki czyta konfigurację od nowa.
- Dodanie reguły: funkcja i wpis w `REGULY` w `backend/nexus/alerts.py` oraz test w
  `backend/tests/test_metryki_alerts.py`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `ALERTS.md` | ten opis | zespół (git) | tak |

## Sprzątanie

Dokument aktualizuje się razem z regułami w `backend/nexus/alerts.py` i progami w `backend/nexus/config.py`.
