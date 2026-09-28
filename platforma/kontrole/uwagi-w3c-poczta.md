# Uwagi porcji w3c-poczta dla koordynatora (ns341156)

Porcja nie zmienia plików czytanych na żywo przez stary serwer ani szablonów fali W2. Na starym
serwerze bez nowych ustawień zachowanie zostaje jak dziś (nadawca „dziennik”), z jedną zamierzoną
różnicą: dziennik dostaje odbiorcę i temat, bez treści z odsyłaczem (token).

## 1. Poczta systemowa — wpisy do `produkcja.env` (i ewentualnie `przedsionek.env`) na ns341156

Po W3a (konto `noreply@danaco-nexus.pl` w Stalwarcie) i W3b (SPF, DKIM, DMARC `danaco-nexus.pl`):

```
NEXUS_PORTAL_MAIL_NADAWCA=smtp
NEXUS_PORTAL_MAIL_KONTO=noreply@danaco-nexus.pl
NEXUS_PORTAL_MAIL_FROM=noreply@danaco-nexus.pl
NEXUS_PORTAL_MAIL_KONTO_PLIK=/danaco/nexus/aplikacja/produkcja/konfiguracja/poczta-systemowa.json
```

- Plik konta: właściciel `danaco-nexus:danaco-nexus`, prawa 600, format jak `NEXUS_POCZTA_CONFIG_FILE`:
  `{"login": "noreply@danaco-nexus.pl", "password": "…", "imap_host": "mail.danaco-nexus.pl",
  "smtp_host": "mail.danaco-nexus.pl", "smtp_port": 465, "smtp_security": "ssl"}`.
  Pusty `NEXUS_PORTAL_MAIL_KONTO_PLIK` = `poczta-systemowa.json` obok pliku skrzynek właściciela.
- Konto systemowe nie trafia do `NEXUS_POCZTA_CONFIG_FILE` (lista skrzynek właściciela w module Poczta).
- Bez pliku konta poczta systemowa idzie do dziennika z ostrzeżeniem — nie przez skrzynkę właściciela.
- Sprawdzenie: `deploy/nexus-cli.sh doctor` — pozycja „poczta portalu” mówi „wysyłka kontem systemowym
  noreply@danaco-nexus.pl (SMTP)” albo zgłasza rozjazd From/koperta (DMARC).

## 2. Rozwiązywanie `mail.danaco-nexus.pl` na samym serwerze

`nexus.mail` łączy się wyłącznie z serwerami o adresach publicznych (`sprawdz_serwer`, także dla konta
systemowego). Wpis w stylu Debiana `127.0.1.1 mail.danaco-nexus.pl …` w `/etc/hosts` na ns341156
zablokowałby pocztę systemową. Warunek: `getent ahosts mail.danaco-nexus.pl` zwraca wyłącznie
`5.39.69.152` (połączenie idzie na własny adres publiczny serwera; certyfikat jest na tę nazwę).

## 3. Wykaz programów dla agenta

Nieaktualne od W2-18: Stalwart jest usługą w `/danaco/uslugi` i nie ma wpisu w rejestrze programów
(`deploy/poczta/instaluj.sh` go nie zakłada, zastany tylko zgłasza). `stalwart` i `stalwart-cli`
zostają w `programy_serwera.UKRYTE` jako dodatkowe zabezpieczenie, a wpisy prowadzące do
`/danaco/uslugi` odrzuca `wpisy_katalogu`.

## 4. Materiały portalu

Zmienione `docs/portal/tresci-blog/05-plany-nexusa.md` i `docs/portal/tresci-startowe/01-pierwsze-uruchomienie.md`
— ponowne wczytanie z `--opublikuj` w produkcji i w przedsionku:

```
deploy/nexus-cli.sh materialy-portalu --katalog docs/portal/tresci-blog --rodzaj blog --opublikuj
deploy/nexus-cli.sh materialy-portalu --katalog docs/portal/tresci-startowe --opublikuj
```

## 5. Do decyzji właściciela

- Dokumenty prawne dostały rozdziały o skrzynkach @nexus.mail.pl (polityka rozdz. 12, regulamin rozdz. 9,
  dalsze przenumerowane) jako usługę w przygotowaniu, bez dat. `WERSJA` i `OBOWIAZUJE_OD` w
  `frontend/src/portal/tresc-prawna.ts` zostały bez zmian — podbicie wersji przy uruchomieniu skrzynek.
- Okres próbny: teksty (cennik, pytania, materiały) mówią, że skrzynka ruszy „poza okresem próbnym”,
  a `docs/poczta/PLAN-USLUGI-POCZTY.md` rozdz. 4.6 liczy stan `probna` jako uprawniający. Rozstrzygnąć
  przed modułem skrzynek (W3c pkt 4).
