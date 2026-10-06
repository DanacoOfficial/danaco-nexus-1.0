# Nexus One: sekret współdzielony z serwerem Sync

`sekret-sync.sh [--przedsionek] zaloz|rotuj|kopiuj` zakłada albo rotuje sekret `X-Nexus-One-Sekret`
(plik `<etap>/konfiguracja/nexus-one-sync-sekret`, konto usługi) i zapisuje kopię dla jednostki serwera Sync,
bo konto usługi nie pisze w `/etc`. Skrypt działa jako root (sam wywołuje `sudo`), CLI woła jako `danaco-nexus`.
`deploy/nexus-cli.sh [--przedsionek] sync-sekret zaloz|rotuj` przekazuje polecenie temu skryptowi.

| Etap | Kopia (`root:nexus-one-sync`, 0640, katalog `/etc/danaco/nexus-one` `root:root` 0755) |
|---|---|
| przedsionek (`--przedsionek`) | `/etc/danaco/nexus-one/sync-sekret-test` |
| produkcja | `/etc/danaco/nexus-one/sync-sekret` |

- `zaloz`: CLI zakłada brakujący sekret (istniejącego nie zmienia), potem kopia.
- `rotuj`: sprawdzenie katalogu i grupy przed rotacją, CLI losuje nowy sekret, potem kopia. Gdy kopii nie da się
  zapisać, skrypt kończy się niezerowym kodem i wypisuje polecenie naprawy; po zapisie skrypt wykonuje `systemctl try-restart` jednostki Nexus One drugiego toru z Sync (`nexus-one2@produkcja`, w przedsionku `nexus-one2@przedsionek`; inna nazwa – `NEXUS_ONE_SYNC_JEDNOSTKA`).
- `kopiuj`: tylko kopia obecnego sekretu, idempotentna (aktualna kopia zostaje bez zmian); niczego nie rotuje.

Zapis atomowy: plik tymczasowy w `/etc/danaco/nexus-one`, `chown`, `chmod`, `mv`. Źródło czyta konto, do którego
należy, a nie root. Wartość sekretu nie jest wypisywana. Test: `backend/tests/test_sekret_sync_skrypt.py`
(katalog docelowy i CLI podmieniane zmiennymi `NEXUS_ONE_ETC` i `NEXUS_CLI`, bez prawdziwego `/etc`).
Opis dla zespołu Nexus One: `docs/integracje/nexus-one.md`, rozdz. 6.

## Wdrożenie E1

Przedsionek: `sudo deploy/nexus-one/sekret-sync.sh --przedsionek kopiuj` (kopia istnieje; skrypt potwierdza treść i prawa).
Produkcja przy wdrożeniu E1: `deploy/nexus-cli.sh sync-sekret zaloz` zakłada sekret produkcji i od razu zapisuje
kopię `/etc/danaco/nexus-one/sync-sekret` (plik Nexusa i kopia powstają w jednym kroku).
