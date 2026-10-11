# Odtwarzanie po awarii

## Stan

Produkcja Nexus Mail nie ma kopii zapasowych (decyzja właściciela z 11.10.2026; `infrastruktura/backup/README.md`). Nie ma więc
celu RPO ani RTO z kopii: po utracie danych produkcji odtworzenie z kopii nie jest możliwe. Powrót do poprzedniej wersji
*aplikacji* zapewnia punkt przywracania wydań (`cofnij.sh nexus-mail 1`), a nie dane.

| Co | Zabezpieczenie | Czego nie chroni |
|---|---|---|
| Wersja aplikacji | poprzednia wersja produkcji zostaje do następnej zmiany; powrót jednym poleceniem | danych baz i poczty |
| Poczta przychodząca w czasie awarii | nadawcy ponawiają doręczenie do 5 dni (RFC 5321), MX wskazuje ten sam host | poczty już doręczonej i skrzynek |
| Konfiguracja serwera poczty | plan generowany z repozytorium (`serwer/stalwart/environments/host-production.json`), nakładany idempotentnie | wiadomości i kont zapisanych w serwerze |
| Domeny i klucze DKIM | klucze w `/etc/danaco/secrets`, rekordy w repozytorium DNS | |

## Scenariusze

**Uszkodzenie wersji aplikacji** — `cofnij.sh nexus-mail 1`; kontrola `scenariusz_poczty.py --dym`.

**Utrata hosta lub danych serwera poczty** — dane poczty i baz `control`, `admin` nie dają się odtworzyć. Odbudowa: host z repozytorium,
`nexus/deploy/poczta/zastosuj.sh --recovery`, `zaloz-etap.sh`, wydanie, ponowne założenie domen (`POST /v1/domains`) i skrzynek;
użytkownicy synchronizują klientów od zera, a wiadomości z okna awarii dostarczą ponownie nadawcy. Gdy adres IP jest nowy: A/AAAA i PTR
oraz rozgrzewanie od początku (`dokumentacja/deployment.md`, rozdział 3).

**Wyciek sekretu** — rotacja według `dokumentacja/operations.md`; wyciek `mail_token_signing_key` wymaga nowego klucza bez
`MAIL_TOKEN_PREVIOUS_KEY` (stare tokeny poczty przestają działać od razu).

## Decyzja do przeglądu

Brak kopii oznacza akceptację ryzyka utraty poczty użytkowników po awarii dysku. Jeśli właściciel zmieni decyzję, wymaga to zatwierdzonej
automatyzacji kopii (poza zakresem tej dokumentacji); narzędzie ręczne do zrzutu stosu lokalnego pozostaje w `infrastruktura/backup`.

## Test odtworzenia

`infrastruktura/scripts/smoke.sh` sprawdza na izolowanym projekcie Compose start stosu i odtworzenie baz ze zrzutu narzędzia ręcznego;
nie dotyczy produkcji. Wynik: `dokumentacja/wydajnosc/odtworzenie.md`.
