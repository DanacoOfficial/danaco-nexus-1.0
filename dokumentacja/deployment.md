# Wdrożenie Nexus Mail

Przewodnik od zera do działającej instalacji produkcyjnej na jednym hoście (Docker Compose, ADR-0026).
Wariant Kubernetes: `infrastruktura/helm/nexus-mail` (te same obrazy, zmienne i sekrety).

## 1. Wymagania

| Zasób | Minimum | Uwagi |
|---|---|---|
| Host | 4 vCPU, 8 GB RAM, 80 GB SSD | Debian 13 lub Ubuntu 24.04; ~10 tys. skrzynek |
| Adresy | stały IPv4 (i IPv6) | IP bez wpisów na listach DNSBL; operator pozwala na ruch wychodzący na port 25 |
| rDNS | PTR obu adresów → `mail.<domena>` | ustawiany u operatora (Terraform: `hcloud_rdns`) |
| DNS | strefa domeny z obsługą TXT, MX, SRV, CAA | Terraform: `infrastruktura/terraform/dns.tf` (Cloudflare) |
| Porty | 25, 465, 587, 993, 995, 4190, 80, 443 (TCP), 443 (UDP) | 22 tylko z sieci administracyjnych |
| Oprogramowanie | Docker 27+ z Compose v2, `make`, `jq`, `openssl` | cloud-init z `terraform/cloud-init.yaml` |

## 2. Maszyna i DNS (Terraform)

```bash
cd infrastruktura/terraform
terraform init
terraform apply -var domain=danaco-nexus.pl -var cloudflare_zone_id=<strefa> \
  -var ssh_public_key="$(cat ~/.ssh/id_ed25519.pub)" -var 'admin_networks=["<sieć>/32"]' \
  -var dkim_rsa_public_key=<klucz> -var dkim_ed25519_public_key=<klucz>
```

Klucze DKIM generuje `scripts/dev-keys.sh` (lub własne narzędzie operatora); publiczne części:
`openssl pkey -in compose/dkim/<domena>/rsa.key -pubout -outform DER | base64 -w0` oraz dla Ed25519
ostatnie 32 bajty `-outform DER`.

### Rekordy DNS dla `danaco-nexus.pl`

| Nazwa | Typ | Wartość |
|---|---|---|
| `mail`, `konto`, `admin`, `mta-sts` | A / AAAA | IPv4 / IPv6 hosta |
| `danaco-nexus.pl` | MX 10 | `mail.danaco-nexus.pl.` |
| `danaco-nexus.pl` | TXT | `v=spf1 mx -all` |
| `r<sufiks>._domainkey` | TXT | `v=DKIM1; k=rsa; p=<RSA>` |
| `e<sufiks>._domainkey` | TXT | `v=DKIM1; k=ed25519; p=<Ed25519>` |
| `_dmarc` | TXT | `v=DMARC1; p=quarantine; rua=mailto:dmarc@danaco-nexus.pl; adkim=s; aspf=s` |
| `_mta-sts` | TXT | `v=STSv1; id=<sufiks>` |
| `_smtp._tls` | TXT | `v=TLSRPTv1; rua=mailto:tlsrpt@danaco-nexus.pl` |
| `_submissions._tcp`, `_imaps._tcp`, `_pop3s._tcp` | SRV | `0 1 465/993/995 mail.danaco-nexus.pl.` |
| PTR IPv4 i IPv6 | PTR | `mail.danaco-nexus.pl.` |

Domeny klientów dostają te same rekordy z płaszczyzny sterowania (`GET /v1/domains/{nazwa}/dns`: rekordy
pogrupowane według celu i gotowy fragment pliku strefy), z własnymi selektorami DKIM; kreator DNS
w Account Center i portalu administratora.

## 3. Instalacja

```bash
git clone <repozytoria> && cd nexus-mail-infra
make images                      # albo obrazy z rejestru: REGISTRY=ghcr.io/<org> TAG=<wersja>
make secrets                     # losowe sekrety w compose/secrets (katalog 0700)
cp compose/.env.example compose/.env && $EDITOR compose/.env
# certyfikat SMTP/IMAP (np. certbot DNS-01 dla mail.<domena>) → compose/tls/mail.crt, mail.key, ca.crt
# klucze DKIM → compose/dkim/<domena>/rsa.key i ed25519.key
# klucz aplikacji Nexus Mail z Nexus Home → compose/secrets/home_app_key
#   (nexus-home-cli klucz-aplikacji nexus-mail; adresy klientów nexus-mail-* w NEXUS_HOME_OIDC_ADRESY_KLIENTOW Home)
docker compose -f compose/compose.yaml up -d --wait
```

`--wait` kończy się, gdy wszystkie usługi są zdrowe (test dymny: 43 s na czystym hoście). Monitoring:
`-f compose/compose.observability.yaml`; asystent z lokalnym modelem: `-f compose/compose.assistant.yaml`.

Weryfikacja:

```bash
docker compose -f compose/compose.yaml ps
docker compose -f compose/compose.yaml exec control-plane \
  node -e "fetch('http://127.0.0.1:13002/mail-tokens/.well-known/openid-configuration').then(r=>r.json()).then(d=>console.log(d.issuer))"
openssl s_client -connect mail.danaco-nexus.pl:465 -quiet </dev/null | head -n1   # 220 …
```

Pierwszy administrator platformy: `sub` jego konta Nexus Home w `PLATFORM_OWNERS` (`compose/.env`);
przy pierwszym logowaniu do portalu dostaje rolę właściciela platformy, kolejnych administratorów nadaje
już portal.

## 3a. Monitoring i ślady

```bash
make secrets    # tworzy też grafana_admin_password
docker compose -f compose/compose.yaml -f compose/compose.observability.yaml up -d --wait
```

Prometheus (zdrowie usług, powitanie SMTP, ważność certyfikatów, 5 reguł alertów), Loki (logi JSON
kontenerów przez Alloy), Tempo (ślady OpenTelemetry z płaszczyzny sterowania i admin-api;
nakładka ustawia `OTEL_EXPORTER_OTLP_ENDPOINT`) i Grafana z pulpitem „Nexus Mail — stan usług”
(ADR-0027). Grafana nie ma publicznego portu — dostęp przez tunel SSH albo dodatkowy host w Caddy
z uwierzytelnieniem.

## 4. Rozgrzewanie IP (warm-up)

Nowy adres nie ma reputacji; duże serwisy (Gmail, Outlook, WP, Onet) ograniczają pocztę z niego.

| Tydzień | Limit wysyłki dziennie (cały serwer) | Działania |
|---|---|---|
| 1 | 50 | tylko poczta do znanych odbiorców; sprawdzenie DMARC/TLS-RPT codziennie |
| 2 | 200 | rejestracja w Google Postmaster Tools i Microsoft SNDS |
| 3 | 1 000 | monitorowanie odrzuceń 4xx/5xx w śladzie wiadomości |
| 4+ | ×2 tygodniowo do docelowego | limity kont nowych (30/dzień) i ogólne (400/dzień) z planu Stalwarta zostają |

Warunki dalszego zwiększania: odsetek odrzuceń < 2%, zgłoszeń spamu < 0,1%, brak wpisu na listach
(Spamhaus, Barracuda, SORBS). Raporty DMARC trafiają do `dmarc@`, TLS-RPT do `tlsrpt@`.

## 5. Aktualizacja

```bash
TAG=<nowa wersja> docker compose -f compose/compose.yaml pull
TAG=<nowa wersja> docker compose -f compose/compose.yaml up -d --wait
```

`stalwart-init` uruchamia się przy każdym `up` i nakłada plan idempotentnie (zmiany planu trafiają do
produkcji tylko tą drogą); migracje baz wykonują usługi przy starcie. Przed aktualizacją: kopia
(`backup/backup.sh`), po niej: `scripts/smoke.sh` na kopii środowiska.
