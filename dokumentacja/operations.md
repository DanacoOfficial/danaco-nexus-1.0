# Runbook operacyjny

Codzienna obsługa instalacji Compose (`infrastruktura/compose`); na danaco-nexus stos etapu uruchamia jednostka
`danaco-nexus-mail@<etap>` (`infrastruktura/deploy/stos/README.md`), a serwer poczty to usługa hosta `danaco-poczta`. Polecenia z katalogu
`infrastruktura`; `dc` = `docker compose -f compose/compose.yaml`.

## Stan i zdrowie

| Pytanie | Polecenie / miejsce |
|---|---|
| Czy wszystko działa? | `dc ps` (kolumna health), Grafana → „Nexus Mail — stan usług” |
| Czy poczta przychodzi? | alert `MailPortDown`; `openssl s_client -starttls smtp -connect mail.<domena>:25` |
| Gdzie utknęła wiadomość? | portal administratora → ślad wiadomości (płaszczyzna sterowania, webhook Stalwarta) |
| Logi usługi | `dc logs --since 1h <usługa>`; Loki: `{service="<usługa>", level="error"}` |
| Kolejka wychodząca | WebUI Stalwarta: port 8080 kontenera `stalwart` nie jest publikowany — tunel SSH do jego adresu w sieci `internal` |

Logi są w JSON, bez treści wiadomości i danych osobowych (identyfikatory, kody, czasy).

## Alerty (Prometheus, `compose/observability/alerts.yml`)

| Alert | Pierwsza reakcja |
|---|---|
| `ServiceDown` | `dc ps`, `dc logs <usługa>`; najczęściej brak bazy lub sekretu — usługa kończy się przy starcie z listą błędów konfiguracji |
| `MailPortDown` | `dc logs stalwart`; sprawdzić certyfikat i wolne miejsce na wolumenie |
| `CertificateExpiresSoon` | odnowić certyfikat SMTP/IMAP (`compose/tls`), `dc restart stalwart` |
| `ScrapeFailing` | eksporter metryk Stalwarta lub Caddy; nie wpływa na pocztę |
| `SlowHealth` | obciążenie hosta (`docker stats`), baza (`pg_stat_activity`) |

## Typowe zadania

**Nowy administrator portalu** — w portalu: Role → nadaj rolę w organizacji (owner/admin/helpdesk/auditor);
każda zmiana w audycie. Właściciele platformy: `PLATFORM_OWNERS` (`dokumentacja/deployment.md`, krok 3).

**Rotacja klucza API Stalwarta** — `dc up -d --force-recreate stalwart-init control-plane`: inicjalizator
tworzy nowy klucz przy każdym uruchomieniu.

**Rotacja klucza tokenów serwera poczty** — obecny `mail_token_signing_key` przenieść do
`MAIL_TOKEN_PREVIOUS_KEY` (publikowany w JWKS), nowy zapisać w `mail_token_signing_key`, odtworzyć
`control-plane`; poprzedni usunąć po co najmniej 10 minutach (5 min tokenu + 5 min pamięci kluczy Stalwarta).

**Rotacja sekretów** — nowy plik w `compose/secrets/<nazwa>`, `dc up -d --force-recreate <usługi>`.
Zmiana `home_app_key` — nowy klucz w Home (`nexus-home-cli klucz-aplikacji nexus-mail`), plik w
`compose/secrets/home_app_key`, odtworzenie `control-plane` i `admin-api`.

**Zmiana planu Stalwarta** (limity, antyspam, domeny systemowe) — zmienne w `compose/.env`, potem
`dc up -d --force-recreate stalwart-init stalwart`. Ręczne zmiany w WebUI zostaną nadpisane przy
następnym starcie — to zamierzone (plan jest jedynym źródłem konfiguracji).

**Konto przejęte / spam z konta** — portal: Użytkownicy → Skrzynki → „Wstrzymaj wysyłkę” (rola
helpdesk lub wyżej, zapis w audycie); właściciel zmienia hasło i wylogowuje obce
urządzenia w panelu konta Nexus Home (drugi składnik logowania to zakres Home); zakładka „Ślad wiadomości” pokazuje, co wyszło.

**Grupa (lista dystrybucyjna) w domenie organizacji** — portal: Domeny → „Grupy” przy domenie → nazwa
i członkowie; zmiana członków i usunięcie w tym samym miejscu (rola admin lub owner). Dostępne dla
domen zweryfikowanych (rekordy DNS na miejscu) — serwer poczty nie obsługuje jeszcze domeny oczekującej.

**Limit skrzynki** — portal: Użytkownicy → Skrzynki → „Limit (GB)” (rola admin lub owner).

**Legal hold** — portal: Użytkownicy → Skrzynki → „Zabezpiecz (legal hold)” (rola admin lub owner,
`policies.write`); skrzynki i jej poczty nie da się usunąć, także przy usunięciu konta, do zdjęcia blokady.

**Zasady logowania** — należą do Nexus Home (ADR-0031); portal ich nie zmienia.

**Konto usunięte w Nexus Home** — zadanie `sync-accounts` (co godzinę) usuwa skrzynki kont, których Home
już nie zna; skrzynki z legal hold zostają do zdjęcia blokady (wynik zadania: `held`).

**Retencja poczty** — portal: Zasady → „Retencja poczty (dni, puste = bez limitu)”. Dobowe zadanie
płaszczyzny sterowania (`POST /v1/organizations/maintenance/apply-retention`) usuwa wiadomości starsze
niż N dni ze skrzynek domen organizacji; skrzynki z legal hold są pomijane (ADR-0028). Usunięcie jest
nieodwracalne poza kopiami zapasowymi.

**Limity wysyłki** — nie ma ich (decyzja właściciela 37, ADR-0101): poczta jest bez limitów wysyłania i
odbierania listów i bez limitów korzystania ze skrzynki, także w planie bezpłatnym. Portal nie ma formularzy limitów,
płaszczyzna sterowania nie ma tras `…/limits` ani zadania `apply-limits`, a plan Stalwarta nie ustawia
progów na konto ani progu nowych kont (kolejne nałożenie planu usuwa dawne zasady). Zostają zabezpieczenia
przed nadużyciem: 429 na trasach HTTP, rozmiar wiadomości 50 MiB i 100 odbiorców (protokół), bany po błędach logowania,
filtr spamu, a administrator organizacji może wstrzymać skrzynkę (`suspended`) albo ustawić jej przydział miejsca.
Podczas rozgrzewania adresu IP operator może ustawić dzienny pułap całego serwera zmienną `WARMUP_DAILY_LIMIT`
(domyślnie wyłączony). Bez przydziałów jedynym ograniczeniem jest dysk hosta — obserwuj go w monitoringu hosta.

**Kwarantanna** — portal: zakładka „Kwarantanna” pokazuje wiadomości z folderów Junk skrzynek
organizacji: data, skrzynka, nadawca, temat i wynik spamu; treści nie widać (ADR-0029). „Zwolnij”
przenosi wiadomość do Odebranych i oznacza ją jako nie-spam (owner, admin, helpdesk); „Usuń” kasuje ją
nieodwracalnie (owner, admin) — w skrzynce z legal hold portal odmawia (409). Komunikat o skrzynkach
bez odpowiedzi oznacza błąd serwera poczty dla części skrzynek; lista jest wtedy niepełna. Każdy
odczyt i każda akcja trafia do audytu (`organization.quarantine.*`).

**Skrzynki współdzielone** — portal: zakładka „Skrzynki współdzielone” (ADR-0030). „Utwórz skrzynkę”
zakłada adres w zweryfikowanej domenie organizacji (nazwy ról, np. `biuro`, `kontakt`, są dozwolone
w domenach klienta); skrzynka nie ma hasła ani właściciela. „Nadaj dostęp” przyjmuje adres skrzynki
użytkownika tej samej organizacji i uprawnienia „odczyt” albo „odczyt i wysyłka”; ponowne nadanie
zmienia uprawnienia. Użytkownik widzi skrzynkę w webmailu jako konto udostępnione (przełącznik kont,
„Wszystkie skrzynki”). „Odbierz dostęp” zdejmuje uprawnienia ze wszystkich folderów, „Usuń skrzynkę”
kasuje ją nieodwracalnie (w legal hold — odmowa 409), a adres pozostaje zarezerwowany na okres karencji.
Helpdesk i audytor widzą listę, zmiany wykonują tylko owner i admin (`shared.write`); każda zmiana
trafia do audytu (`organization.shared.*`). Uwagi eksploatacyjne:

- Folder założony w skrzynce współdzielonej po nadaniu dostępu nie jest widoczny dla członków; ponowne
  „Nadaj dostęp” z tymi samymi uprawnieniami rozszerza je na nowe foldery.
- Pierwsze nadanie na świeżo założonej skrzynce może skończyć się błędem 409, jeśli serwer poczty nie
  utworzył jeszcze folderów konta grupowego — ponów po chwili (niesprawdzone na żywym Stalwarcie).
- Wysyłka jako skrzynka współdzielona („odczyt i wysyłka”, prawo `maySubmit`) wymaga tożsamości
  nadawcy w kliencie; zachowanie Stalwarta 0.16.24 przy wysyłce przez członka nie zostało jeszcze
  sprawdzone testem integracyjnym.
- Limit, legal hold i wstrzymanie wysyłki skrzynki współdzielonej ustawia operator platformy
  (`PUT /v1/mailboxes/{id}/…` płaszczyzny sterowania), nie portal.

**Aliasy skrzynki** — portal: Użytkownicy → Skrzynki → „Aliasy” (adresy po przecinku); płaszczyzna
sterowania odrzuca adres zajęty albo w domenie niezweryfikowanej.

**Programy pocztowe bez OpenID Connect** (Thunderbird, Apple Mail, telefon przez IMAP) — konto nie
ma hasła na serwerze poczty (katalog OIDC jest domyślny), więc użytkownik tworzy w webmailu „Hasła
aplikacji” → nazwa programu → hasło pokazane raz. Ustawienia: IMAP `mail.<domena>:993` (TLS),
SMTP `mail.<domena>:465` (TLS) lub `587` (STARTTLS), POP3 `995`, użytkownik = adres e-mail.
Odwołanie hasła w tym samym panelu działa od razu.

**Adres na liście DNSBL** — sprawdzić ślad wiadomości (źródło spamu), zawiesić konto, wniosek o
usunięcie z listy; do czasu usunięcia: przekaźnik (`OUTBOUND_RELAY=host:port` w `.env`).

**Raporty DMARC i TLS-RPT** — zadanie `collect-reports` (co godzinę) pobiera załączniki ze skrzynek `dmarc@` i `tlsrpt@` serwera poczty, parsuje
je (RFC 7489, RFC 8460), zapisuje zestawienia w bazie `control` i oznacza wiadomości kluczem `$processed`; `purge-reports` usuwa
sparsowane raporty starsze niż `REPORT_DATA_RETENTION_DAYS`. Zestawienia: `GET /v1/reports/dmarc` i `GET /v1/reports/tls` płaszczyzny sterowania, w portalu trasy raportów domeny.
Wiadomość, której nie da się sparsować, zostaje w skrzynce (bez oznaczenia) i trafia do dziennika zadania.

**Kolejka wychodząca** — płaszczyzna sterowania: `GET /v1/queue` (lista wiadomości z liczbą prób i ostatnim błędem), `GET /v1/queue/summary`,
`DELETE /v1/queue/{id}` (usunięcie wpisu). Portal udostępnia je rolom platformy `queue.read` i `queue.write` jako `/v1/platform/queue`.

**Monitoring** — `GET /v1/platform/monitoring` w admin-api (stan usług, ważność certyfikatów z `MONITOR_CERTIFICATE_TARGETS`, rozmiar kolejki).
Na danaco-nexus uzupełniają go sondy hosta poczty (`danaco-poczta-sondy.timer`).

**Rotacja kluczy DKIM domeny systemowej** — po przejęciu domeny przez płaszczyznę sterowania (`POST /v1/domains`) rotację prowadzi ona sama, tak jak
dla domen klientów: `POST /v1/domains/{domena}/dkim/rotate`, publikacja nowych rekordów DNS, po propagacji zadanie `advance-dkim` uaktywnia nowe klucze i wycofuje stare
(`serwer/README.md`, „Rotacja kluczy DKIM domen systemowych”).

**Eksport skrzynki** — `GET /v1/me/mailboxes/{id}/export` zwraca skrzynkę w formacie mboxrd (RFC 4155); folder i słowa kluczowe wiadomości są w
nagłówkach `X-Nexus-Folder` i `X-Nexus-Keywords`. Wiadomość większa niż `EXPORT_MAX_MESSAGE_BYTES` nie jest pobierana w całości. Jednocześnie
trwa jeden eksport danej skrzynki (409 `export-in-progress`); każdy eksport trafia do audytu (`mailbox.export`).

**Wylogowanie z Nexus Home** — odbiorca back-channel logout (`POST /v1/auth/backchannel-logout`, ADR-0040) zapisuje unieważnienie sesji;
`userinfo` odrzuca tokeny poczty wystawione przed nim. Pętla `sync-accounts` pozostaje zabezpieczeniem, dopóki Home nie wysyła powiadomień.

**Eksport i usunięcie danych osoby (RODO; administratorem danych jest użytkownik, Danaco jest podmiotem przetwarzającym)** — poczta: eksport
mboxrd skrzynki (`GET /v1/me/mailboxes/{id}/export`); kalendarze, zadania i kontakty: standardowe protokoły CalDAV i CardDAV albo eksport ICS i vCard
w kliencie; klucze publiczne WKD: `GET /v1/me/openpgp-keys`. Usunięcie: konto Home usunięte w Home znika z Nexus Mail przy najbliższym zadaniu
`sync-accounts` (skrzynki, grupy, domeny, konta zewnętrzne, zgoda rezerwacji i klucze WKD; legal hold wstrzymuje usunięcie skrzynki).

**Aktualizacje aplikacji desktop** — manifest `latest.json` (`version`, `notes`, `pub_date`, `platforms.<platforma>.url` i `.signature`) w katalogu
`data/desktop-releases` etapu; bez niego trasa `/desktop-releases/` odpowiada 404 (ADR-0079). Podpis pakietów składa krok wydania desktopu kluczem właściciela.

## Kopie zapasowe

Produkcja nie ma kopii zapasowych (decyzja właściciela z 11.10.2026): `dokumentacja/dr.md`. Nieodwracalne są
zwłaszcza retencja poczty, usunięcie skrzynki i usunięcie konta.

## Aktualizacje

`dokumentacja/deployment.md`, rozdział 4.
