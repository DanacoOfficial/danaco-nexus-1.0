# Kopie zapasowe i odtwarzanie (DR)

## Zakres kopii

| Plik | Treść | Sposób |
|---|---|---|
| `accounts.dump`, `control.dump`, `admin.dump` | bazy usług | `pg_dump -Fc` na działającym serwerze (spójny zrzut transakcyjny); odtwarzanie `pg_restore --clean` |
| `stalwart.tar.gz` | wolumen Stalwarta (RocksDB: skrzynki, ustawienia, kolejka) | archiwum przy wstrzymanym kontenerze (`docker compose pause`) |
| `secrets.tar.gz` | `compose/secrets`, `tls`, `dkim` | archiwum plików |
| `SHA256SUMS` | sumy kontrolne | weryfikowane przed odtworzeniem |

Katalog kopii ma prawa 0700, pliki 0600. Kopia zawiera sekrety — przechowywana poza hostem
w zaszyfrowanym magazynie (np. `restic` z kluczem poza serwerem).

## Harmonogram, RPO i RTO

| Parametr | Wartość | Uzasadnienie |
|---|---|---|
| Częstotliwość | co godzinę (timer systemd lub cron: `backup/backup.sh /var/backups/nexus/$(date +%Y%m%dT%H)`) | wstrzymanie Stalwarta trwa sekundy; SMTP ponawia doręczenia |
| RPO | 1 h | odstęp między kopiami |
| RTO | 30 min | pobranie kopii, `restore.sh`, start i zdrowie wszystkich usług |
| Retencja | 48 kopii godzinowych, 30 dziennych, 12 miesięcznych | |

Poczta przychodząca w oknie awarii nie ginie: nadawcy ponawiają doręczenie do 5 dni (RFC 5321).

## Odtworzenie

```bash
backup/restore.sh /var/backups/nexus/<kopia>
```

Skrypt sprawdza sumy, zatrzymuje stos, przywraca sekrety i klucze, wolumen Stalwarta i bazy, a potem
uruchamia całość z `--wait` (do zdrowia wszystkich usług).

Test odtworzenia (bramka F15): kopia działającego stosu z kontem i wiadomością, odtworzenie na czystych
wolumenach, porównanie liczby kont, organizacji i wiadomości w skrzynce — wynik w `docs/wydajnosc/`
repozytorium koordynacji.
