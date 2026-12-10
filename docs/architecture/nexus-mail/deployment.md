<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/deployment.md -->
<!-- Responsibility:   Documents deployment.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Wdrożenie

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Wdrożenie |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator · deweloper |
| **Przeznaczenie** | Opisuje uruchomienie Nexus Mail na serwerze produkcyjnym i na samodzielnym hoście Docker Compose: wymagania, rekordy DNS, instalację, rozgrzewanie adresu IP i aktualizacje. |
| **Zakres** | wymagania hosta, rekordy DNS domeny systemowej, instalacja Compose, monitoring, rozgrzewanie adresu IP, aktualizacje |
| **Poza zakresem** | obsługa codzienna — [Runbook operacyjny](operations.md); powrót wersji — [Powrót wersji i skutki braku kopii](dr.md); kolejność kroków na serwerze produkcyjnym — [Stos etapu](../../../tools/nexus-mail-stack/README.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [Runbook operacyjny](operations.md) · [Powrót wersji i skutki braku kopii](dr.md) · [Instalacja od zera](installation-from-zero.md) · [Stos etapu](../../../tools/nexus-mail-stack/README.md) |
| **Źródła normatywne** | `tools/nexus-mail-stack/compose` · `deploy/release.conf` · `deploy/steps/build-mail` · `tools/nexus-mail-server/render-host-plan.sh` |
| **Zasada nadrzędna** | Gdy opis i pliki Compose różnią się, rozstrzygają pliki Compose. |

---

## Spis treści

1. [Sposoby uruchomienia](#1-sposoby-uruchomienia)
2. [Wymagania hosta Compose](#2-wymagania-hosta-compose)
   - [2.1 Rekordy DNS dla domeny systemowej](#21-rekordy-dns-dla-domeny-systemowej)
3. [Instalacja Compose](#3-instalacja-compose)
   - [3.1 Monitoring i ślady](#31-monitoring-i-ślady)
4. [Rozgrzewanie adresu IP](#4-rozgrzewanie-adresu-ip)
5. [Aktualizacje](#5-aktualizacje)

---

## 1. Sposoby uruchomienia

Dwa sposoby uruchomienia, oba z tych samych obrazów, zmiennych i sekretów:

- **serwer produkcyjny (produkcja Danaco)** — stos etapu z serwerem poczty hosta `danaco-poczta` ([ADR-0032](../../adr/nexus-mail/0032-one-address-and-server-mail-host.md)). Kolejność kroków,
  sekrety i wpisy w Nexus Home: [stos etapu](../../../tools/nexus-mail-stack/README.md). Plan serwera poczty: `nexus/deploy/poczta` (repozytorium
  `nexus`), generowany skryptem `tools/nexus-mail-server/render-host-plan.sh` z pliku środowiska hosta (`DANACO_NEXUS_1_MAIL_HOST_ENVIRONMENT`, konfiguracja serwera).
- **Samodzielny host Docker Compose** (ADR-0026) — własny Stalwart w stosie, opisany niżej. Helm i Terraform nie są używane ([ADR-0034](../../adr/nexus-mail/0034-without-helm-terraform-and-backup.md)); wdrożenie to Docker Compose i skrypty wydań.

---

## 2. Wymagania hosta Compose

| Zasób | Minimum | Uwagi |
|---|---|---|
| Host | 4 vCPU, 8 GB RAM, 80 GB SSD | Debian 13 lub Ubuntu 24.04; ~10 tysięcy skrzynek |
| Adresy | stały IPv4 (i IPv6) | IP bez wpisów na listach DNSBL; operator pozwala na ruch wychodzący na port 25 |
| rDNS | PTR obu adresów prowadzi do `mail.<domena>` | ustawiany u operatora |
| DNS | strefa domeny z obsługą TXT, MX, SRV, CAA | rekordy z tabeli niżej, ustawiane ręcznie lub skryptem operatora |
| Porty | 25, 465, 587, 993, 995, 4190, 80, 443 (TCP), 443 (UDP) | 22 tylko z sieci administracyjnych |
| Oprogramowanie | Docker 27+ z Compose v2, `make`, `jq`, `openssl`, Node.js (skrypty konserwacyjne) | |

### 2.1 Rekordy DNS dla domeny systemowej

| Nazwa | Typ | Wartość |
|---|---|---|
| `mail`, `mta-sts` | A / AAAA | IPv4 / IPv6 hosta |
| `autoconfig`, `autodiscover`, `openpgpkey` | CNAME | host sieciowy poczty (`poczta.<domena>`) |
| `<domena>` | MX 10 | `mail.<domena>.` |
| `<domena>` | TXT | `v=spf1 mx -all` |
| `r<sufiks>._domainkey` | TXT | `v=DKIM1; k=rsa; p=<RSA>` |
| `e<sufiks>._domainkey` | TXT | `v=DKIM1; k=ed25519; p=<Ed25519>` |
| `_dmarc` | TXT | `v=DMARC1; p=quarantine; rua=mailto:dmarc@<domena>; adkim=s; aspf=s` |
| `_mta-sts` | TXT | `v=STSv1; id=<identyfikator>` (`${MTA_STS_MODE}v1`) |
| `_smtp._tls` | TXT | `v=TLSRPTv1; rua=mailto:tlsrpt@<domena>` |
| `_submissions._tcp`, `_imaps._tcp`, `_pop3s._tcp` | SRV | `0 1 465/993/995 mail.<domena>.` |
| PTR IPv4 i IPv6 | PTR | `mail.<domena>.` |

Ustawienia konta i portal administratora nie mają własnych nazw: serwer Caddy obsługuje je pod `/ustawienia` i `/admin` hosta poczty, więc rekordów `konto` i `admin` nie ma.

Publiczne części kluczy DKIM: `openssl pkey -in compose/dkim/<domena>/rsa.key -pubout -outform DER | base64 -w0`; dla Ed25519 ostatnie
32 bajty `-outform DER`.

Domeny klientów dostają te same rekordy z płaszczyzny sterowania (`GET /v1/domains/{nazwa}/dns`: rekordy pogrupowane według celu i
gotowy fragment pliku strefy) z własnymi selektorami DKIM; kreator DNS jest w Account Center i w portalu administratora. Nazwy
`mta-sts.`, `autoconfig.` i `autodiscover.` domeny klienta wskazują CNAME-em na host usługi, a odpowiedzi daje płaszczyzna sterowania
(ADR-0035). Aby odbierać raporty DMARC innych domen na adres `dmarc@<domena systemowa>`, domena systemowa publikuje rekordy autoryzacji
`<domena klienta>._report._dmarc` (`GET /v1/domains/report-authorizations`).

---

## 3. Instalacja Compose

```bash
cd infrastruktura
make images                      # albo obrazy z rejestru: REGISTRY=<rejestr> TAG=<wersja>
make secrets                     # losowe sekrety w compose/secrets (katalog 0700)
cp compose/.env.example compose/.env && $EDITOR compose/.env
# certyfikat SMTP/IMAP → compose/tls/mail.crt, mail.key, ca.crt
# klucze DKIM → compose/dkim/<domena>/rsa.key i ed25519.key
# klucz aplikacji Nexus Mail z Nexus Home → compose/secrets/home_app_key
#   (nexus-home-cli klucz-aplikacji nexus-mail; adresy klientów nexus-mail-* w DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS Home)
docker compose -f compose/compose.yaml up -d --wait
```

`--wait` kończy się, gdy wszystkie usługi są zdrowe. Monitoring: `-f compose/compose.observability.yaml`; asystent (proxy do asystenta Nexusa):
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

### 3.1 Monitoring i ślady

```bash
make secrets    # tworzy też grafana_admin_password
docker compose -f compose/compose.yaml -f compose/compose.observability.yaml up -d --wait
```

Prometheus (zdrowie usług, powitanie SMTP, ważność certyfikatów, reguły alertów), Loki (logi JSON kontenerów przez Alloy), Tempo (ślady
OpenTelemetry) i Grafana z pulpitem „Nexus Mail — stan usług” (ADR-0027). Grafana jest pod `grafana.<domena>` w Caddy.

---

## 4. Rozgrzewanie adresu IP

Nowy adres nie ma reputacji; duże serwisy ograniczają pocztę z niego. Dobowy limit całego serwera ustawia `limits.warmupMessagesPerDay`
w środowisku hosta (w kontenerze zmienna `WARMUP_DAILY_LIMIT`); plan nakłada go jako ogólny limit wysyłki, a po rozgrzaniu pole usuwa się
z planu i nakłada plan ponownie. Limitów na konto i progu nowych kont plan nie ma ([ADR-0101](../../adr/nexus-mail/0101-mail-without-limits-plan.md)); ten pułap całego serwera jest jedynym i decyzją operacyjną hosta, domyślnie wyłączony. Kształt obiektu `MtaOutboundThrottle` bez klucza zgadza się ze schematem wydania ([ADR-0111](../../adr/nexus-mail/0111-plan-server-mail-toward-schema-releases.md)); jego działanie na żywym serwerze
trzeba sprawdzić po pierwszym nałożeniu planu próbą wysyłki ponad limit.

| Tydzień | Limit dzienny | Działania |
|---|---|---|
| 1 | 50 | poczta do znanych odbiorców; raporty DMARC i TLS-RPT sprawdzane codziennie (portal prowadzi do raporty) |
| 2 | 200 | rejestracja w Google Postmaster Tools i Microsoft SNDS |
| 3 | 1 000 | odrzucenia 4xx/5xx w śladzie wiadomości |
| 4 i dalej | ×2 tygodniowo do docelowego | |

Warunki zwiększania: odrzucenia poniżej 2%, zgłoszenia spamu poniżej 0,1%, brak wpisu na listach (Spamhaus, Barracuda, SORBS). Każde
zwiększenie to zmiana pola w środowisku i ponowne nałożenie planu (`zastosuj.sh` na hoście poczty, `stalwart-init` w Compose).

---

## 5. Aktualizacje

Compose:

```bash
TAG=<nowa wersja> docker compose -f compose/compose.yaml pull
TAG=<nowa wersja> docker compose -f compose/compose.yaml up -d --wait
```

`stalwart-init` uruchamia się przy każdym `up` i nakłada plan idempotentnie (zmiany planu trafiają do produkcji tylko tą drogą); migracje
baz wykonują usługi przy starcie. Po aktualizacji: `scripts/smoke.sh`.

serwer produkcyjny: `sudo danaco-release build mail`, `sudo danaco-release preview mail` (staging), `sudo danaco-release promote mail` (production), powrót `sudo danaco-release rollback mail`
([stos etapu](../../../tools/nexus-mail-stack/README.md)). Poprzednia wersja produkcji zostaje punktem przywracania do następnej zmiany.

---

*Koniec dokumentu. Wdrożenie — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
