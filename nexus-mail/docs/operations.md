# Runbook operacyjny

Codzienna obsługa instalacji Compose (`nexus-mail-infra/compose`). Polecenia z katalogu `nexus-mail-infra`;
`dc` = `docker compose -f compose/compose.yaml`.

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
każda zmiana w audycie. Rola platformy tylko przez bazę (`docs/deployment.md`, krok 3).

**Rotacja klucza API Stalwarta** — `dc up -d --force-recreate stalwart-init control-plane`: inicjalizator
tworzy nowy klucz przy każdym uruchomieniu.

**Rotacja sekretów** — nowy plik w `compose/secrets/<nazwa>`, `dc up -d --force-recreate <usługi>`.
`accounts_cookie_keys` przyjmuje listę po przecinku (pierwszy podpisuje, wszystkie weryfikują) — dopisać
nowy na początku, stary usunąć po czasie życia sesji. `accounts_data_key` szyfruje dane w spoczynku —
jego zmiana wymaga migracji; bez niej nie rotować.

**Zmiana planu Stalwarta** (limity, antyspam, domeny systemowe) — zmienne w `compose/.env`, potem
`dc up -d --force-recreate stalwart-init stalwart`. Ręczne zmiany w WebUI zostaną nadpisane przy
następnym starcie — to zamierzone (plan jest jedynym źródłem konfiguracji).

**Konto przejęte / spam z konta** — portal: Użytkownicy → Skrzynki → „Wstrzymaj wysyłkę” (rola
helpdesk lub wyżej, zapis w audycie); w Account Center właściciel zmienia hasło, włącza aplikację
uwierzytelniającą i wylogowuje obce urządzenia (sekcja „Bezpieczeństwo”); zakładka „Ślad wiadomości”
pokazuje, co wyszło.

**Grupa (lista dystrybucyjna) w domenie organizacji** — portal: Domeny → „Grupy” przy domenie → nazwa
i członkowie; zmiana członków i usunięcie w tym samym miejscu (rola admin lub owner). Dostępne dla
domen zweryfikowanych (rekordy DNS na miejscu) — serwer poczty nie obsługuje jeszcze domeny oczekującej.

**Limit skrzynki** — portal: Użytkownicy → Skrzynki → „Limit (GB)” (rola admin lub owner).

**Legal hold** — portal: Użytkownicy → Skrzynki → „Zabezpiecz (legal hold)” (rola admin lub owner,
`policies.write`); skrzynki i jej poczty nie da się usunąć, także przy usunięciu konta, do zdjęcia blokady.

**Zasady logowania organizacji** — portal: Zasady → „Wymagaj drugiego składnika (MFA)” i „Minimalna
długość hasła” (8–128; rola admin lub owner, `policies.write`). Egzekwuje je Nexus Accounts przy
następnym logowaniu i przy zmianie hasła.

**Retencja poczty** — portal: Zasady → „Retencja poczty (dni, puste = bez limitu)”. Dobowe zadanie
płaszczyzny sterowania (`POST /v1/organizations/maintenance/apply-retention`) usuwa wiadomości starsze
niż N dni ze skrzynek domen organizacji; skrzynki z legal hold są pomijane (ADR-0028). Usunięcie jest
nieodwracalne poza kopiami zapasowymi.

**Kwarantanna** — portal: zakładka „Kwarantanna” pokazuje wiadomości z folderów Junk skrzynek
organizacji: data, skrzynka, nadawca, temat i wynik spamu; treści nie widać (ADR-0029). „Zwolnij”
przenosi wiadomość do Odebranych i oznacza ją jako nie-spam (owner, admin, helpdesk); „Usuń” kasuje ją
nieodwracalnie (owner, admin) — w skrzynce z legal hold portal odmawia (409). Komunikat o skrzynkach
bez odpowiedzi oznacza błąd serwera poczty dla części skrzynek; lista jest wtedy niepełna. Każdy
odczyt i każda akcja trafia do audytu (`organization.quarantine.*`).

**Aliasy skrzynki** — portal: Użytkownicy → Skrzynki → „Aliasy” (adresy po przecinku); płaszczyzna
sterowania odrzuca adres zajęty albo w domenie niezweryfikowanej.

**Programy pocztowe bez OpenID Connect** (Thunderbird, Apple Mail, telefon przez IMAP) — konto nie
ma hasła na serwerze poczty (katalog OIDC jest domyślny), więc użytkownik tworzy w webmailu „Hasła
aplikacji” → nazwa programu → hasło pokazane raz. Ustawienia: IMAP `mail.<domena>:993` (TLS),
SMTP `mail.<domena>:465` (TLS) lub `587` (STARTTLS), POP3 `995`, użytkownik = adres e-mail.
Odwołanie hasła w tym samym panelu działa od razu.

**Adres na liście DNSBL** — sprawdzić ślad wiadomości (źródło spamu), zawiesić konto, wniosek o
usunięcie z listy; do czasu usunięcia: przekaźnik (`OUTBOUND_RELAY=host:port` w `.env`).

## Kopie zapasowe

Co godzinę `backup/backup.sh /var/backups/nexus/$(date +%Y%m%dT%H)` (timer systemd), kopia poza host.
Odtworzenie i RPO/RTO: `nexus-mail-infra/backup/README.md` oraz `docs/dr.md`.

## Aktualizacje

`docs/deployment.md`, krok 5. Obrazy są podpisane (cosign): `cosign verify ghcr.io/<org>/nexus-mail-<usługa>:<wersja>
--certificate-identity-regexp 'https://github.com/<org>/' --certificate-oidc-issuer https://token.actions.githubusercontent.com`.
