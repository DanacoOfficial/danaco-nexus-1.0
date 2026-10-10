# Środowisko wykonawcze Nexus Mail — wynik Fazy 0

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Klasa dokumentu** | Raport pomiarowy |
| **Data pomiaru** | 2026-09-29 |
| **Host** | `danaco-nexus` (produkcyjny serwer Nexusa) |
| **Zasada nadrzędna** | Stos deweloperski Nexus Mail nie dotyka usług produkcyjnych działających na tym samym hoście. |

## 1. Host

| Parametr | Wartość |
|---|---|
| System | Ubuntu 26.04 (jądro Linux 7.0.0-34-generic, x86_64) |
| CPU | 32 wątki (`nproc`) |
| RAM | 125 GiB (ok. 112 GiB dostępne), swap 15 GiB |
| Dysk `/danaco` | 1,7 TB, 799 GB wolne (RAID `/dev/md5`) |
| Dysk `/` | 30 GB, 6,8 GB wolne — **nie** nadaje się na magazyn obrazów kontenerów |
| KVM | `/dev/kvm`, grupa `kvm`; `admin` dopisany do grup `kvm` i `docker` (działa w nowych sesjach; w bieżącej przez `sg`/`sudo`) |
| Zapora | UFW aktywne (nftables) |
| Sieć wychodząca | HTTPS do npm, GitHub, archiwum Ubuntu działa |

## 2. Narzędzia

| Narzędzie | Stan | Uwagi |
|---|---|---|
| git | 2.53.0 | |
| Node.js | 26.8.2 | |
| pnpm / npm | 12.4.2 / 11.19.1 | magazyn pnpm w `/danaco-nexus/danaco-cache/pnpm` |
| Rust (`rustc`, `cargo`) | 1.98.1 | |
| Java | OpenJDK 21.0.12 | Gradle 9.8 |
| Tauri CLI | 2.11.5 | `tauri-driver`, `WebKitWebDriver`, `Xvfb` dostępne (E2E desktop) |
| Android SDK | `/danaco-nexus/danaco-programs/kod/android/sdk` | emulator Androida 15 x86_64 (`android-emulator`), `adb`, `bundletool`, `maestro`, `appium` |
| Xcode | brak (host Linux) | iOS → `BLOCKERS.md` |
| Docker | brak → **zainstalowany 29.1.3** (Faza 0) | `data-root` `/danaco-nexus/danaco-cache/docker`, magazyn containerd `/danaco-nexus/danaco-cache/containerd`, domyślny adres publikacji portów `127.0.0.1` (`/etc/docker/daemon.json`) — kontener nie wystawi portu poza hosta z pominięciem UFW; ADR-0016 |
| Podman | zainstalowany 5.7.0 | zapasowy; `admin` ma zakres `subuid/subgid` 165536:65536 |
| Docker Compose | v2 (`docker compose`) | |
| PostgreSQL | 18.6 (`/danaco-nexus/danaco-services/postgresql`) | produkcyjny klaster Nexusa na 5433 — **nie używać**; dla projektu osobny klaster `initdb` |
| Valkey | `/danaco-nexus/danaco-programs/bin/valkey-server` | osobna instancja projektu |
| Stalwart | 0.16.24 + `stalwart-cli` 1.0.12 (`/danaco-nexus/danaco-mail/server/app`) | ten sam plik binarny co produkcja; instancja projektu z własnym `config.json` i danymi |
| ClamAV | brak → **zainstalowany 1.5.4** (Faza 0) | `clamav-freshclam` pobiera sygnatury; `clamd` systemowy |
| Rspamd | brak | kandydat apt `rspamd 3.8.1` (nieużywany — Stalwart ma własny filtr) |
| Ollama | **brak** | do instalacji w `/danaco-nexus/danaco-cache` (bramka F12); lokalnie jest `bielik` (llama.cpp, tylko CLI) |
| Playwright | Chromium 1243 w `/danaco-nexus/danaco-cache/playwright` | |
| Klienci poczty do testów interoperacyjności | `himalaya` (IMAP, SMTP, JMAP), `python-komunikacja` (IMAPClient, caldav, icalendar), `radicale`, `khard`, `mbsync`, `msmtp`, `notmuch`, `mailpit` | |
| Bezpieczeństwo | `semgrep`, `codeql`, `gitleaks`, `osv-scanner`, `trivy`, `zap`, `testssl.sh`, `hadolint`, `shellcheck` | |
| Wydajność | `k6` | |
| CI | `actionlint`, `yamllint` | |
| Design | `style-dictionary` 5.5, `storybook`, `favicons` | |

## 3. Usługi produkcyjne na hoście (nie wolno ich zmieniać)

| Port | Proces | Rola |
|---|---|---|
| 25, 465, 587, 993 | `stalwart` (jednostka `danaco-poczta`) | produkcyjna poczta `danaco-nexus.pl`, `nexus.mail.pl` |
| 127.0.0.1:8080 | `stalwart` | API zarządzania produkcji |
| 80, 443 | `caddy` | brama HTTPS (także `danaco-nexus.pl`) |
| 127.0.0.1:5433 | PostgreSQL Nexusa | |
| 127.0.0.1:6335/6336 | Qdrant | |
| 127.0.0.1:8930, 8950, 8940, 8010 | Nexus API, FrankenPHP, LanguageTool | |

Wniosek: pełny stos pocztowy uruchamiany lokalnie **na portach zastępczych, wyłącznie na 127.0.0.1**,
z danymi w katalogu obszaru roboczego. Przydział portów — `infrastruktura/dokumentacja/ports.md`.

## 4. Ekosystem Nexus — co istnieje

| Oczekiwane repozytorium | Stan | Skutek |
|---|---|---|
| `nexus-account` (Nexus One) | **nie istnieje** pod tą nazwą. System kont Nexusa to `backend/nexus/portal/konta.py`, `logowania.py` (FastAPI, Python) w `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/nexus`; brak OIDC, JWKS, WebAuthn | ADR-0008: `nexus-mail-accounts` jako dostawca OIDC całego ekosystemu; Nexus federuje się do niego później |
| `nexus-design-system` | istnieje jako `design-tokens/*.json` (W3C Design Tokens) i `marka/design-system/DESIGN_SYSTEM.md` w repozytorium Nexusa | ADR-0009: Nexus Mail Design System rozszerza tokeny Nexusa |
| Repozytorium strony `danaco-nexus.pl` | witryna i aplikacja Nexusa (`/danaco-nexus/danaco-projects/danaco-nexus-1.0/nexus/witryna`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/nexus`) — produkcyjne, poza zakresem zmian | Account Center jako samodzielna aplikacja + fragment konfiguracji Caddy + instrukcja podpięcia (`BLOCKERS.md`) |
| Poprzednie prace pocztowe | `dokumentacja/poczta/PLAN-USLUGI-POCZTY.md` i `deploy/poczta/` w repozytorium Nexusa: deklaratywny plan konfiguracji Stalwarta 0.16 (NDJSON, `stalwart-cli apply`), limity wysyłki, domeny `danaco-nexus.pl` i `nexus.mail.pl` | wiedza o formacie konfiguracji 0.16 użyta w `nexus-mail-server` |

## 5. Uruchomienie stosu pocztowego lokalnie

| Wymaganie zlecenia | Wynik |
|---|---|
| Docker i sieć kontenerowa z portami 25/465/587/143/993/110/995/443 | Docker zainstalowany (sprawdzone: `hello-world`, publikacja portu trafia na `127.0.0.1`). Porty 25/465/587/993/80/443 hosta zajęte przez produkcję — w sieci kontenerów porty standardowe, na hoście zastępcze, wyłącznie `127.0.0.1` (ADR-0016) |
| Magazyn obrazów | `/danaco-nexus/danaco-cache/containerd` i `/danaco-nexus/danaco-cache/docker` (partycja `/danaco`) |

## 6. Ograniczenia środowiska wpływające na pracę

1. Katalog domowy jest zamknięty do zapisu nowych wpisów: każda budowa ładuje `. /etc/profile.d/51-danaco-cache.sh`.
2. Brak hosta macOS: budowy macOS i iOS tylko w CI na runnerach macOS (`BLOCKERS.md`).
3. Brak Windows: budowa Windows tylko w CI (`BLOCKERS.md`).
4. Publiczny DNS, rDNS, port 25 wychodzący dla nowej instancji — zasoby zewnętrzne (`BLOCKERS.md`).
