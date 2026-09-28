# W2b-3 — klucz API Qdranta: wpisy do jednostek i konfiguracji

Do scalenia przez koordynatora razem z szablonami jednostek z W2-3 (gałąź `przeprowadzka/w2-03`).
Gałąź `przeprowadzka/w2b-3`, rewizja bazowa `edc5c4e`. Plan: W2b pkt 3, ustalenie przeglądu K-08.

## Co zmienia kod

- `NEXUS_QDRANT_API_KEY_FILE` (`backend/nexus/config.py`) wskazuje plik z samym kluczem.
  Brak ustawienia albo pusta wartość oznacza połączenie bez klucza, jak dziś.
- Klucz wysyłają:
  - baza wiedzy — `KnowledgeBase` przekazuje `QdrantClient(api_key=…)`, a pięć miejsc, które ją
    tworzą, zostaje bez zmian;
  - gotowość pokazu — `demo/gotowosc.py` dodaje nagłówek `api-key`;
  - `doctor` — z kluczem pyta o `/collections` i oczekuje HTTP 200, bez klucza pyta o `/readyz`
    jak dotąd. Endpointy `/readyz`, `/healthz` i `/livez` Qdrant udostępnia bez klucza, więc
    klucza nie sprawdzają.
- Plik nieczytelny albo pusty: ostrzeżenie w dzienniku, połączenie bez klucza (Qdrant odpowie
  401), `doctor` na czerwono („brak klucza API”).

## Stary serwer (ns3066572) — bez zmian

Ustawienia nie ma, a jednostka Qdranta nie ma `EnvironmentFile`. Pliki czytane na żywo
(`deploy/qdrant/config.yaml`, `deploy/wydania/*.env`, jednostki) zostają nietknięte.

## ns341156 — pliki klucza (W4 pkt 3, przed pierwszym startem usług)

Katalog `/danaco/nexus/aplikacja/produkcja/konfiguracja/` (danaco-nexus, 700):

| Plik | Treść | Kto czyta |
|---|---|---|
| `qdrant-api-key` | sam klucz | Nexus (`NEXUS_QDRANT_API_KEY_FILE`) |
| `qdrant.env` | `QDRANT__SERVICE__API_KEY=<ten sam klucz>` | systemd dla `danaco-nexus-qdrant` (`EnvironmentFile`) |

Oba pliki: właściciel danaco-nexus, prawa 600. Polecenie jest idempotentne: istniejącego klucza
nie zmienia, a `qdrant.env` zawsze odtwarza z `qdrant-api-key`. Klucz nie pojawia się w
argumentach procesów, bo `printf` jest wbudowany w `sh`:

```bash
sudo -u danaco-nexus sh -c '
  set -eu; umask 077; K="$1"
  [ -s "$K/qdrant-api-key" ] || openssl rand -hex 32 > "$K/qdrant-api-key"
  printf "QDRANT__SERVICE__API_KEY=%s\n" "$(cat "$K/qdrant-api-key")" > "$K/qdrant.env"
  chmod 600 "$K/qdrant-api-key" "$K/qdrant.env"
' sh /danaco/nexus/aplikacja/produkcja/konfiguracja
```

`chmod` jest potrzebny, bo przy domyślnym ACL katalogu sam `umask` daje 660. Wymiana klucza:
nowy klucz do `qdrant-api-key` (`openssl rand -hex 32 >` jako danaco-nexus), to samo polecenie,
potem restart Qdranta i usług Nexusa.

## Wpis w jednostce `danaco-nexus-qdrant.service` (szablon z W2-3)

```ini
[Service]
EnvironmentFile=/danaco/nexus/aplikacja/produkcja/konfiguracja/qdrant.env
```

- Ścieżka bez `-` na początku: gdy pliku brak, Qdrant się nie uruchomi. Nie może ruszyć po
  cichu bez klucza.
- Klucza nie ma w `config.yaml` ani w jego szablonie z W2-4. Qdrant nie rozwija zmiennych w pliku
  konfiguracji, a zmienne `QDRANT__…` mają pierwszeństwo przed tym plikiem.
- Ten sam klucz chroni REST (6335) i gRPC (6336).
- systemd czyta `EnvironmentFile` przed zmianą konta, więc prawa 600 dla danaco-nexus wystarczą.

## Wpis w konfiguracji Nexusa — produkcja i przedsionek

W plikach zmiennych, które czytają `danaco-nexus-api`, `danaco-nexus-worker`,
`danaco-nexus-przedsionek`, `danaco-nexus-worker-przedsionek` oraz `deploy/nexus-cli.sh` (`doctor`,
`przeindeksuj-wiedze`):

```
NEXUS_QDRANT_API_KEY_FILE=/danaco/nexus/aplikacja/produkcja/konfiguracja/qdrant-api-key
```

- Przedsionek wskazuje ten sam plik. Qdrant jest jeden (przedsionek ma w nim własną kolekcję,
  W2 pkt 7), więc klucz też jest jeden. Oba etapy działają na koncie danaco-nexus.
- Jeśli szablon jednostek przedsionka z W2-3 zamyka `produkcja/` (`InaccessiblePaths=`,
  `TemporaryFileSystem=`), przedsionek dostaje kopię `qdrant-api-key` w
  `przedsionek/konfiguracja/` (`cp` jako danaco-nexus, `chmod 600`) i tam wskazuje ustawienie.
  Kopia musi mieć ten sam klucz, więc przy wymianie klucza zmienia się oba pliki.
- To zwykłe ustawienie `NEXUS_*` w pliku zmiennych etapu, a nie wpis w jednostce.

## Kolejność przy włączaniu klucza na działającym serwerze

1. Pliki klucza, ustawienie Nexusa i restart usług Nexusa. Qdrant bez klucza ignoruje nagłówek
   `api-key`, więc nic nie przestaje działać.
2. `EnvironmentFile` w jednostce Qdranta, `systemctl daemon-reload` i restart Qdranta.

Przy odwrotnej kolejności baza wiedzy dostaje 401 aż do restartu Nexusa. Na ns341156 oba kroki
wykonuje się w W4 pkt 3, przed pierwszym startem usług.

## Kontrola na ns341156 (Weryfikacja W2b: „żądanie do Qdrant bez klucza → 401”)

- `curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:6335/collections` → `401`;
- `deploy/nexus-cli.sh doctor` → w wierszu `qdrant`: `…/collections z kluczem API → HTTP 200`;
- `curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:6335/readyz` → `200` bez klucza.
  Tak ma być: to sprawdzenie zdrowia.

## Uwagi

- `qdrant-client` przy kluczu i adresie `http://` wypisuje raz na proces ostrzeżenie
  „Api key is used with an insecure connection.”. W tym układzie to szum: Qdrant słucha wyłącznie
  na 127.0.0.1, więc klucz nie opuszcza maszyny.
- Plik klucza nie jest montowany w piaskownicy agenta, a zmienne `NEXUS_*` nie przechodzą do
  procesu CLI (`PRZEDROSTKI_CLI` w `runner.py`). Klucz uzupełnia KR-2 (W2b-1), które odcina
  piaskownicy pętlę zwrotną.
