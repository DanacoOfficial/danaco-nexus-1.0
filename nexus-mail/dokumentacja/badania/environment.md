# Nexus Mail — Środowisko wykonawcze — pomiar z 2026-09-29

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
| **Tytuł** | Środowisko wykonawcze — pomiar z 2026-09-29 |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Zapisuje stan hosta danaco-nexus, narzędzi i usług produkcyjnych w dniu pomiaru oraz wnioski dla stosu deweloperskiego. |
| **Zakres** | host, narzędzia, usługi produkcyjne, ekosystem Nexus, uruchomienie stosu lokalnie, ograniczenia |
| **Poza zakresem** | stan hosta po 2026-09-29 — wymaga nowego pomiaru |
| **Dokument nadrzędny** | [Badania](README.md) |
| **Dokumenty powiązane** | [Wymagania produktowe](../prd.md) · [Architektura](../architektura/README.md) · [Badania](README.md) |
| **Źródła normatywne** | pomiar hosta z 2026-09-29 |
| **Zasada nadrzędna** | Zapis historyczny z dnia pomiaru; stos deweloperski Nexus Mail nie dotyka usług produkcyjnych działających na tym samym hoście. |

---

## Spis treści

1. [Host](#1-host)
2. [Narzędzia](#2-narzędzia)
3. [Usługi produkcyjne na hoście (nie wolno ich zmieniać)](#3-usługi-produkcyjne-na-hoście-nie-wolno-ich-zmieniać)
4. [Ekosystem Nexus — co istnieje](#4-ekosystem-nexus--co-istnieje)
5. [Uruchomienie stosu pocztowego lokalnie](#5-uruchomienie-stosu-pocztowego-lokalnie)
6. [Ograniczenia środowiska wpływające na pracę](#6-ograniczenia-środowiska-wpływające-na-pracę)

---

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

---

## 2. Narzędzia

| Narzędzie | Stan | Uwagi |
|---|---|---|
| git | 2.53.0 | |
| Node.js | 26.8.2 | |
| pnpm / npm | 12.4.2 / 11.19.1 | magazyn pnpm w `/danaco-nexus/danaco-cache/pnpm` |
| Rust (`rustc`, `cargo`) | 1.98.1 | |
| Java | OpenJDK 21.0.12 | Gradle 9.8 |
| Tauri CLI | 2.11.5 | `tauri-driver`, `WebKitWebDriver`, `Xvfb` dostępne (E2E desktop) |
| Android SDK | `/danaco-nexus/danaco-programs/code/android/sdk` | emulator Androida 15 x86_64 (`android-emulator`), `adb`, `bundletool`, `maestro`, `appium` |
| Xcode | brak (host Linux) | iOS: [rejestr blokad](../blokady.md) |
| Docker | brak → **zainstalowany 29.1.3** | `data-root` `/danaco-nexus/danaco-cache/docker`, magazyn containerd `/danaco-nexus/danaco-cache/containerd`, domyślny adres publikacji portów `127.0.0.1` (`/etc/docker/daemon.json`) — kontener nie wystawi portu poza hosta z pominięciem UFW; ADR-0016 |
| Podman | zainstalowany 5.7.0 | zapasowy; `admin` ma zakres `subuid/subgid` 165536:65536 |
| Docker Compose | v2 (`docker compose`) | |
| PostgreSQL | 18.6 (`/danaco-nexus/danaco-services/postgresql`) | produkcyjny klaster Nexusa na 5433 — **nie używać**; dla projektu osobny klaster `initdb` |
| Valkey | `/danaco-nexus/danaco-programs/bin/valkey-server` | osobna instancja projektu |
| Stalwart | 0.16.24 + `stalwart-cli` 1.0.12 (`/danaco-nexus/danaco-mail/server/app`) | ten sam plik binarny co production; instancja projektu z własnym `config.json` i danymi |
| ClamAV | brak → **zainstalowany 1.5.4** | `clamav-freshclam` pobiera sygnatury; `clamd` systemowy |
| Rspamd | brak | kandydat apt `rspamd 3.8.1` (nieużywany — Stalwart ma własny filtr) |
| Playwright | Chromium 1243 w `/danaco-nexus/danaco-cache/playwright` | |
| Klienci poczty do testów interoperacyjności | `himalaya` (IMAP, SMTP, JMAP), `python-komunikacja` (IMAPClient, caldav, icalendar), `radicale`, `khard`, `mbsync`, `msmtp`, `notmuch`, `mailpit` | |
| Bezpieczeństwo | `semgrep`, `codeql`, `gitleaks`, `osv-scanner`, `trivy`, `zap`, `testssl.sh`, `hadolint`, `shellcheck` | |
| Wydajność | `k6` | |
| Walidacja plików | `actionlint`, `yamllint` | bez CI i GitHub Actions wydania przechodzą przez lokalną kontrolę (ADR-0038) |
| Design | `style-dictionary` 5.5, `storybook`, `favicons` | |

---

## 3. Usługi produkcyjne na hoście (nie wolno ich zmieniać)

| Port | Proces | Rola |
|---|---|---|
| 25, 465, 587, 993 | `stalwart` (jednostka `danaco-poczta`) | produkcyjna poczta `danaco-nexus.pl`, `nexus.mail.pl` |
| 127.0.0.1:8080 | `stalwart` | API zarządzania production |
| 80, 443 | `caddy` | serwer HTTPS (także `danaco-nexus.pl`) |
| 127.0.0.1:5433 | PostgreSQL Nexusa | |
| 127.0.0.1:6335/6336 | Qdrant | |
| 127.0.0.1:8930, 8950, 8940, 8010 | Nexus API, FrankenPHP, LanguageTool | |

Wniosek: pełny stos pocztowy uruchamiany lokalnie **na portach zastępczych, wyłącznie na 127.0.0.1**,
z danymi w katalogu obszaru roboczego. Przydział portów — zmienne `PORT_*` w plikach Compose (`infrastruktura/compose`).

---

## 4. Ekosystem Nexus — co istnieje

| Oczekiwane repozytorium | Stan | Skutek |
|---|---|---|
| `nexus-account` (Nexus One) | **nie istnieje** pod tą nazwą. System kont Nexusa to `backend/nexus/portal/konta.py`, `logowania.py` (FastAPI, Python) w `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/nexus`; brak OIDC, JWKS, WebAuthn | ADR-0008: `nexus-mail-accounts` jako dostawca OIDC całego ekosystemu; Nexus federuje się do niego później |
| `nexus-design-system` | istnieje jako `design-tokens/*.json` (W3C Design Tokens) i `marka/design-system/DESIGN_SYSTEM.md` w repozytorium Nexusa | ADR-0009: Nexus Mail Design System rozszerza tokeny Nexusa |
| Repozytorium strony `danaco-nexus.pl` | witryna i aplikacja Nexusa (`/danaco-nexus/danaco-projects/danaco-nexus-1.0/nexus/witryna`, `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/nexus`) — produkcyjne, poza zakresem zmian | Account Center jako samodzielna aplikacja + fragment konfiguracji Caddy + instrukcja podpięcia (`dokumentacja/blokady.md`) |
| Poprzednie prace pocztowe | `dokumentacja/poczta/PLAN-USLUGI-POCZTY.md` i `deploy/poczta/` w repozytorium Nexusa: deklaratywny plan konfiguracji Stalwarta 0.16 (NDJSON, `stalwart-cli apply`), domeny `danaco-nexus.pl` i `nexus.mail.pl` | wiedza o formacie konfiguracji 0.16 użyta w `nexus-mail-server` |

---

## 5. Uruchomienie stosu pocztowego lokalnie

| Wymaganie zlecenia | Wynik |
|---|---|
| Docker i sieć kontenerowa z portami 25/465/587/143/993/110/995/443 | Docker zainstalowany (sprawdzone: `hello-world`, publikacja portu trafia na `127.0.0.1`). Porty 25/465/587/993/80/443 hosta zajęte przez production — w sieci kontenerów porty standardowe, na hoście zastępcze, wyłącznie `127.0.0.1` (ADR-0016) |
| Magazyn obrazów | `/danaco-nexus/danaco-cache/containerd` i `/danaco-nexus/danaco-cache/docker` (partycja `/danaco`) |

---

## 6. Ograniczenia środowiska wpływające na pracę

1. Katalog domowy jest zamknięty do zapisu nowych wpisów: każda budowa ładuje `. /etc/profile.d/51-danaco-cache.sh`.
2. Brak hosta macOS: budowy macOS i iOS na maszynie z macOS podłączonej do kontroli wydań ([rejestr blokad](../blokady.md)).
3. Brak Windows: budowa Windows na maszynie z Windows podłączonej do kontroli wydań ([rejestr blokad](../blokady.md)).
4. Publiczny DNS, rDNS, port 25 wychodzący dla nowej instancji — zasoby zewnętrzne ([rejestr blokad](../blokady.md)).

---

*Koniec dokumentu. Środowisko wykonawcze — pomiar z 2026-09-29 — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
