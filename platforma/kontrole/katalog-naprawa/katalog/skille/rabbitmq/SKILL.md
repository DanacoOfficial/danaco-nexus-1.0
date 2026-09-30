---
name: rabbitmq
description: Narzędzia wiersza poleceń brokera RabbitMQ 4.3.6 – rabbitmqctl (węzeł, użytkownicy, uprawnienia, vhosty, kolejki, polityki), rabbitmq-diagnostics (status, ping, kontrole zdrowia, alarmy, nasłuch), rabbitmq-plugins (włączanie i lista wtyczek, m.in. panel zarządzania), rabbitmq-queues (kolejki kworum, repliki, lider), rabbitmq-streams (strumienie i offsety) oraz rabbitmq-upgrade (tryb serwisowy węzła przy aktualizacji). Sięgaj po ten skill, gdy trzeba sprawdzić stan brokera AMQP, założyć użytkownika i vhost dla aplikacji, włączyć wtyczkę albo zdiagnozować kolejkę. Samo uruchamianie brokera na żądanie opisuje skill uslugi-zaplecza-na-zadanie.
license: RabbitMQ – Mozilla Public License 2.0 i Apache License 2.0 (wersja 2.0 dla klientów). Bez ograniczeń użycia komercyjnego.
---

# rabbitmq – polecenia administracyjne brokera

## 1. Do czego służy i kiedy sięgać

Sześć poleceń w `/danaco/programy/bin/` (nakładki na `/danaco/programy/serwery/rabbitmq/program/sbin/`) łączy się z węzłem RabbitMQ przez Erlang (nazwa węzła i ciasteczko). Start i zatrzymanie brokera (`rabbitmq-server -detached`, izolacja zmiennymi `RABBITMQ_BASE`, `RABBITMQ_NODENAME`, `RABBITMQ_ENABLED_PLUGINS_FILE`) opisuje `uslugi-zaplecza-na-zadanie`; ten skill dotyczy poleceń do już działającego węzła.

| Polecenie | Zakres | Typowe podpolecenia |
|---|---|---|
| `rabbitmqctl` | węzeł i wszystko, co w nim jest | `status`, `list_users`, `add_user`, `set_permissions`, `list_vhosts`, `add_vhost`, `list_queues`, `list_connections`, `list_consumers`, `set_policy`, `purge_queue`, `delete_queue`, `environment`, `report`, `stop_app`, `start_app`, `stop`, `shutdown`, `version` |
| `rabbitmq-diagnostics` | diagnostyka i kontrole zdrowia (tylko odczyt) | `ping`, `status`, `is_running`, `check_running`, `alarms`, `check_alarms`, `listeners`, `memory_breakdown`, `server_version`, `maybe_stuck`, `environment` |
| `rabbitmq-plugins` | wtyczki | `list`, `enable`, `disable`, `set`, `is_enabled`, `directories` |
| `rabbitmq-queues` | kolejki replikowane (kworum) | `quorum_status`, `stream_status`, `peek`, `grow`, `shrink`, `add_member`, `delete_member`, `transfer_leadership`, `rebalance`, `reclaim_quorum_memory` |
| `rabbitmq-streams` | strumienie | `stream_status`, `coordinator_status`, `add_replica`, `delete_replica`, `restart_stream`, `transfer_leadership`, `grow`, `shrink` |
| `rabbitmq-upgrade` | aktualizacja węzła | `drain`, `revive`, `await_online_quorum_plus_one`, `post_upgrade`, `has_reached_target_cluster_size` |

Wszystkie przyjmują wspólne opcje: `--node WĘZEŁ`, `--timeout SEKUNDY`, `--longnames`, `--quiet`. Pomoc: `POLECENIE help` (lista) i `POLECENIE help PODPOLECENIE` (opcje).

## 2. Polecenia bez zmiany stanu (bezpieczne)

- `rabbitmqctl version` i `rabbitmq-diagnostics version` – wersja narzędzi (próba: `4.3.6`), działają bez węzła.
- `rabbitmq-diagnostics ping`, `status`, `is_running`, `listeners`, `alarms` – stan działającego węzła; `check_running` i `check_alarms` kończą się kodem różnym od zera, gdy węzeł nie działa lub są alarmy (nadają się do bramek).
- `rabbitmqctl list_queues name messages consumers`, `list_vhosts`, `list_users`, `list_connections`, `list_bindings`, `list_exchanges` – odczyt.
- `rabbitmq-queues quorum_status NAZWA`, `rabbitmq-streams stream_status NAZWA`, `rabbitmq-plugins list`, `directories` – odczyt.

Próba bez działającego węzła: `rabbitmqctl status` z nazwą węzła, którego nie ma, kończy się komunikatem „unable to perform an operation on node … Target node is not running” wraz z listą typowych przyczyn (węzeł niedostępny, niezgodne ciasteczko Erlanga, węzeł wyłączony) – to poprawny wynik diagnostyczny, nie awaria narzędzia.

## 3. Polecenia zmieniające stan – tylko dla własnego, izolowanego węzła

`add_user`, `add_vhost`, `set_permissions`, `set_policy`, `purge_queue`, `delete_queue`, `stop_app`, `stop`, `shutdown`, `reset`, `force_reset`, `rabbitmq-plugins enable|disable|set`, `rabbitmq-queues grow|shrink|rebalance`, `rabbitmq-streams restart_stream` i `rabbitmq-upgrade drain` zmieniają broker albo przerywają obsługę klientów. Nie uruchamia się ich na węźle, którego nie założył sam wykonujący zadanie, a `reset` i `force_reset` kasują wszystkie dane węzła.

Węzeł projektowy uruchamia się z własnym katalogiem i nazwą (`RABBITMQ_BASE`, `RABBITMQ_MNESIA_BASE`, `RABBITMQ_LOG_BASE`, `RABBITMQ_NODENAME=nazwa@localhost`), a każde polecenie administracyjne dostaje ten sam zestaw zmiennych albo `--node nazwa@localhost`. Wtyczki przed startem włącza się bez węzła: `RABBITMQ_ENABLED_PLUGINS_FILE=plik rabbitmq-plugins --offline enable rabbitmq_management`. Opcja `--offline` obowiązuje wyłącznie dla `enable`, `disable` i `set` – `rabbitmq-plugins list --offline` kończy się błędem „Invalid options for this command”.

## 4. Pułapki

- Nazwa węzła i `epmd` (port 4369) są wspólne dla całego hosta; dwa węzły o tej samej nazwie kolidują, więc nazwa musi być własna dla projektu.
- Nowy użytkownik nie ma uprawnień do żadnego vhosta, dopóki nie zostanie ustawione `set_permissions`; użytkownik `guest` łączy się tylko z `localhost`.
- `rabbitmqctl stop` wymaga pliku PID węzła lokalnego; `shutdown` go nie wymaga i pilnuje zakończenia maszyny wirtualnej.
- Hasła użytkowników podaje się z pliku lub zmiennej, nie w wierszu poleceń zapisywanym w historii.
- Polecenie `rotate_logs` jest przestarzałe i nic nie robi, `check_local_alarms` – także (alarmy lokalne usunięto; służy `alarms`/`check_alarms`).
