# Disaster Recovery

## Cele

| Parametr | Wartość | Jak osiągnięty |
|---|---|---|
| RPO | 1 h | kopia co godzinę (`backup/backup.sh`), wysyłana poza host |
| RTO | 30 min | nowy host z Terraform (~5 min), obrazy z rejestru, `backup/restore.sh`, `--wait` do zdrowia |
| Poczta przychodząca w czasie awarii | bez strat | nadawcy ponawiają doręczenie do 5 dni (RFC 5321); MX wskazuje ten sam host |

## Co jest w kopii

Bazy `control`, `admin` (`pg_dump -Fc`), wolumen Stalwarta (skrzynki, kolejka, ustawienia —
RocksDB, archiwum przy wstrzymanym kontenerze), sekrety, certyfikat SMTP/IMAP i klucze DKIM; sumy
SHA-256 sprawdzane przed odtworzeniem. Poza kopią: obrazy (rejestr), konfiguracja (repozytorium
`nexus-mail-infra`), stan Terraform (zdalny backend operatora).

## Scenariusze

**Utrata hosta** — `terraform apply` (ten sam adres IP, jeśli zachowany jako primary IP — rDNS i reputacja
zostają), `make images` lub pobranie obrazów, skopiowanie ostatniej kopii, `backup/restore.sh <kopia>`.
Gdy IP jest nowe: zaktualizować A/AAAA i PTR, rozpocząć rozgrzewanie (`dokumentacja/deployment.md`, krok 4).

**Uszkodzenie bazy jednej usługi** — `backup/restore.sh` odtwarza całość; dla jednej bazy:
`dc exec -T postgres pg_restore -U nexus -d <baza> --clean --if-exists --no-owner < <kopia>/<baza>.dump`.

**Uszkodzenie danych Stalwarta** — zatrzymać `stalwart`, odtworzyć wolumen z `stalwart.tar.gz` (jak
w `restore.sh`), uruchomić; wiadomości z okna od ostatniej kopii nadawcy dostarczą ponownie, poczta
wysłana w tym oknie jest w skrzynkach „Wysłane” klientów offline (synchronizacja JMAP).

**Wyciek sekretu** — rotacja według `dokumentacja/operations.md`; wyciek `mail_token_signing_key` wymaga nowego klucza
bez `MAIL_TOKEN_PREVIOUS_KEY` (stare tokeny poczty przestają działać od razu).

## Test odtworzenia

`infrastruktura/scripts/smoke.sh` przy każdej zmianie wdrożenia i co kwartał na kopii produkcyjnej:
czysty projekt, `up --wait`, znacznik w każdej bazie, kopia, `down --volumes`, odtworzenie, porównanie.
Wynik ostatniego testu: `dokumentacja/wydajnosc/odtworzenie.md`.
