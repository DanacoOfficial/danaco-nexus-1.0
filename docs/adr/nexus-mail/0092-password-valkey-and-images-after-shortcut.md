<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0092-password-valkey-and-images-after-shortcut.md -->
<!-- Responsibility:   Documents 0092-password-valkey-and-images-after-shortcut.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0092: Hasło Valkey z pliku sekretu i obrazy przypięte do skrótu

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `infrastruktura/compose/compose.yaml` i nakładki, `infrastruktura/deploy/stos/zaloz-etap.sh`, `infrastruktura/Makefile`, wszystkie `Dockerfile` oraz `compose.observability.yaml`

## Kontekst

Valkey trzyma sesje aplikacji web (zaszyfrowane) i liczniki limitów. Na etapach hosta jego port jest opublikowany na `127.0.0.1`, więc nie chronią go granice sieci kontenerów.
Obrazy wskazywane tagami zmieniają treść bez zmiany nazwy.

## Rozważone warianty

| Kryterium | Hasło w argumentach polecenia | Hasło z pliku sekretu do pliku konfiguracji kontenera | Bez hasła |
|---|---|---|---|
| Hasło widoczne w `ps` i `docker inspect` | tak | nie | nie dotyczy |
| Zgodność z zasadą sekretów w plikach (`*_FILE`) | nie | tak | nie dotyczy |
| Koszt | mały | mały (jedna linia startowa) | brak ochrony |

## Decyzja

1. Valkey startuje poleceniem, które zapisuje `requirepass` z `/run/secrets/valkey_password` do pliku konfiguracyjnego w kontenerze (maska 0077) i uruchamia serwer z tym plikiem;
   kontrola zdrowia używa zmiennej `REDISCLI_AUTH`. Hasła nie ma w argumentach żadnego procesu.
2. Każda aplikacja web dostaje adres swojej bazy Valkey z hasłem w pliku sekretu (`web_valkey_url`, `center_valkey_url`, `admin_valkey_url`) przez `VALKEY_URL_FILE`; pliki
   zakłada `zaloz-etap.sh` (produkcja: `127.0.0.1:<port>`, przedsionek: nazwa kontenera) oraz `make secrets`.
3. Obrazy w `FROM` i `image:` mają skrót `@sha256:…` (obrazy usług budowane lokalnie są wskazywane przez identyfikatory wersji, ADR-0026). Aktualizacja skrótu: pobrać nowy obraz, zapisać
   jego skrót i zmienić wiersz w jednym commicie z opisem powodu.

## Konsekwencje

- Skróty zapisano według stanu z 11.10.2026; ich bieżącą zgodność z rejestrem obrazów potwierdza kontrola wydania przy budowie.
- Domyślny adres Valkey w `aplikacja/tests/e2e/stack.sh` nie ma hasła: stos E2E z tym Valkey wymaga hasła w `E2E_VALKEY_URL` (zakres klientów).
- Nowe sekrety etapu: `valkey_password`, `web_valkey_url`, `center_valkey_url`, `admin_valkey_url` (`infrastruktura/deploy/stos/README.md`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
