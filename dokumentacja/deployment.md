# Wdrożenie Nexus Mail

Dwa sposoby uruchomienia, oba z tych samych obrazów, zmiennych i sekretów:

- **danaco-nexus (produkcja Danaco)** — stos etapu z serwerem poczty hosta `danaco-poczta` (ADR-0032). Kolejność kroków,
  sekrety i wpisy w Nexus Home: `infrastruktura/deploy/stos/README.md`. Plan serwera poczty: `nexus/deploy/poczta` (repozytorium
  `nexus`), generowany z `serwer/stalwart/environments/host-production.json`.
- **Samodzielny host Docker Compose** (ADR-0026) — własny Stalwart w stosie, opisany niżej. Helm i Terraform usunięto (ADR-0034).

## 1. Wymagania hosta Compose

| Zasób | Minimum | Uwagi |
|---|---|---|
| Host | 4 vCPU, 8 GB RAM, 80 GB SSD | Debian 13 lub Ubuntu 24.04; ~10 tys. skrzynek |
| Adresy | stały IPv4 (i IPv6) | IP bez wpisów na listach DNSBL; operator pozwala na ruch wychodzący na port 25 |
| rDNS | PTR obu adresów → `mail.<domena>` | ustawiany u operatora |
| DNS | strefa domeny z obsługą TXT, MX, SRV, CAA | rekordy z tabeli niżej, ustawiane ręcznie lub skryptem operatora |
| Porty | 25, 465, 587, 993, 995, 4190, 80, 443 (TCP), 443 (UDP) | 22 tylko z sieci administracyjnych |
| Oprogramowanie | Docker 27+ z Compose v2, `make`, `jq`, `openssl`, Node.js (skrypty konserwacyjne) | |

### Rekordy DNS dla domeny systemowej

| Nazwa | Typ | Wartość |
|---|---|---|
| `mail`, `konto`, `admin`, `mta-sts` | A / AAAA | IPv4 / IPv6 hosta |
| `<domena>` | MX 10 | `mail.<domena>.` |
| `<domena>` | TXT | `v=spf1 mx -all` |
| `r<sufiks>._domainkey` | TXT | `v=DKIM1; k=rsa; p=<RSA>` |
| `e<sufiks>._domainkey` | TXT | `v=DKIM1; k=ed25519; p=<Ed25519>` |
| `_dmarc` | TXT | `v=DMARC1; p=quarantine; rua=mailto:dmarc@<domena>; adkim=s; aspf=s` |
| `_mta-sts` | TXT | `v=STSv1; id=<identyfikator>` (`${MTA_STS_MODE}v1`) |
| `_smtp._tls` | TXT | `v=TLSRPTv1; rua=mailto:tlsrpt@<domena>` |
| `_submissions._tcp`, `_imaps._tcp`, `_pop3s._tcp` | SRV | `0 1 465/993/995 mail.<domena>.` |
| PTR IPv4 i IPv6 | PTR | `mail.<domena>.` |

Publiczne części kluczy DKIM: `openssl pkey -in compose/dkim/<domena>/rsa.key -pubout -outform DER | base64 -w0`; dla Ed25519 ostatnie
32 bajty `-outform DER`.

Domeny klientów dostają te same rekordy z płaszczyzny sterowania (`GET /v1/domains/{nazwa}/dns`: rekordy pogrupowane według celu i
gotowy fragment pliku strefy) z własnymi selektorami DKIM; kreator DNS jest w Account Center i w portalu administratora. Nazwy
`mta-sts.`, `autoconfig.` i `autodiscover.` domeny klienta wskazują CNAME-em na host usługi, a odpowiedzi daje płaszczyzna sterowania
(ADR-0035). Aby odbierać raporty DMARC innych domen na adres `dmarc@<domena systemowa>`, domena systemowa publikuje rekordy autoryzacji
`<domena klienta>._report._dmarc` (`GET /v1/domains/report-authorizations`).

## 2. Instalacja Compose

```bash
cd infrastruktura
make images                      # albo obrazy z rejestru: REGISTRY=<rejestr> TAG=<wersja>
make secrets                     # losowe sekrety w compose/secrets (katalog 0700)
cp compose/.env.example compose/.env && $EDITOR compose/.env
# certyfikat SMTP/IMAP → compose/tls/mail.crt, mail.key, ca.crt
# klucze DKIM → compose/dkim/<domena>/rsa.key i ed25519.key
# klucz aplikacji Nexus Mail z Nexus Home → compose/secrets/home_app_key
#   (nexus-home-cli klucz-aplikacji nexus-mail; adresy klientów nexus-mail-* w NEXUS_HOME_OIDC_ADRESY_KLIENTOW Home)
docker compose -f compose/compose.yaml up -d --wait
```

`--wait` kończy się, gdy wszystkie usługi są zdrowe. Monitoring: `-f compose/compose.observability.yaml`; asystent z lokalnym modelem:
`-f compose/compose.assistant.yaml`.

Weryfikacja:

```bash
docker compose -f compose/compose.yaml ps
docker compose -f compose/compose.yaml exec control-plane \
  node -e "fetch('http://127.0.0.1:13002/mail-tokens/.well-known/openid-configuration').then(r=>r.json()).then(d=>console.log(d.issuer))"
openssl s_client -connect mail.<domena>:465 -quiet </dev/null | head -n1   # 220 …
```

Pierwszy administrator platformy: `sub` jego konta Nexus Home w `PLATFORM_OWNERS` (`compose/.env`); w portalu zakłada organizacje i nadaje
role kolejnym administratorom.

### Monitoring i ślady

```bash
make secrets    # tworzy też grafana_admin_password
docker compose -f compose/compose.yaml -f compose/compose.observability.yaml up -d --wait
```

Prometheus (zdrowie usług, powitanie SMTP, ważność certyfikatów, reguły alertów), Loki (logi JSON kontenerów przez Alloy), Tempo (ślady
OpenTelemetry) i Grafana z pulpitem „Nexus Mail — stan usług” (ADR-0027). Grafana jest pod `grafana.<domena>` w Caddy.

## 3. Rozgrzewanie IP (warm-up)

Nowy adres nie ma reputacji; duże serwisy ograniczają pocztę z niego. Dobowy limit całego serwera ustawia `limits.warmupMessagesPerDay`
w środowisku hosta (w kontenerze zmienna `WARMUP_DAILY_LIMIT`); plan nakłada go jako ogólny limit wysyłki, a po rozgrzaniu pole usuwa się
z planu i nakłada plan ponownie. Limitów na konto i progu nowych kont plan nie ma (decyzja 37, ADR-0101); ten pułap całego serwera jest jedynym i decyzją operacyjną hosta, domyślnie wyłączony. Działanie tego ograniczenia na żywym serwerze (obiekt
`MtaOutboundThrottle` bez klucza) trzeba potwierdzić przy pierwszym nałożeniu planu: `plan.py sprawdz --schemat`, potem próba wysyłki ponad limit.

| Tydzień | Limit dzienny | Działania |
|---|---|---|
| 1 | 50 | poczta do znanych odbiorców; raporty DMARC i TLS-RPT sprawdzane codziennie (portal → raporty) |
| 2 | 200 | rejestracja w Google Postmaster Tools i Microsoft SNDS |
| 3 | 1 000 | odrzucenia 4xx/5xx w śladzie wiadomości |
| 4 i dalej | ×2 tygodniowo do docelowego | |

Warunki zwiększania: odrzucenia poniżej 2%, zgłoszenia spamu poniżej 0,1%, brak wpisu na listach (Spamhaus, Barracuda, SORBS). Każde
zwiększenie to zmiana pola w środowisku i ponowne nałożenie planu (`zastosuj.sh` na hoście poczty, `stalwart-init` w Compose).

## 4. Aktualizacja

Compose:

```bash
TAG=<nowa wersja> docker compose -f compose/compose.yaml pull
TAG=<nowa wersja> docker compose -f compose/compose.yaml up -d --wait
```

`stalwart-init` uruchamia się przy każdym `up` i nakłada plan idempotentnie (zmiany planu trafiają do produkcji tylko tą drogą); migracje
baz wykonują usługi przy starcie. Po aktualizacji: `scripts/smoke.sh`.

danaco-nexus: `zbuduj.sh nexus-mail`, `wypchnij.sh nexus-mail przedsionek`, `wypchnij.sh nexus-mail produkcja`, powrót `cofnij.sh nexus-mail 1`
(`infrastruktura/deploy/stos/README.md`). Poprzednia wersja produkcji zostaje punktem przywracania do następnej zmiany.
