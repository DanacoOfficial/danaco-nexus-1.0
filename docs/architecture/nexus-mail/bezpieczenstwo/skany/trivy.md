# Nexus Mail — Skan trivy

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
| **Tytuł** | Skan trivy |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Zapisuje wynik skanu obrazów kontenerów trivy z 2026-09-30 i wykonane poprawki. |
| **Zakres** | wyniki przed i po poprawkach |
| **Poza zakresem** | aktualny stan po zmianach kodu od 2026-09-30 — wymaga nowego skanu; zestawienie skanów — [Bezpieczeństwo](../README.md) |
| **Dokument nadrzędny** | [Bezpieczeństwo](../README.md) |
| **Dokumenty powiązane** | [Bezpieczeństwo](../README.md) · [STRIDE](../stride.md) · [ASVS](../asvs-5.0-l2.md) |
| **Źródła normatywne** | logi skanu poza repozytorium |
| **Zasada nadrzędna** | Wynik dotyczy stanu kodu z dnia skanu (nazwy repozytoriów w tabelach są historyczne, sprzed konsolidacji do jednego repozytorium). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Pierwszy skan](#2-pierwszy-skan)
3. [Poprawki](#3-poprawki)
4. [Wynik po poprawkach](#4-wynik-po-poprawkach)

---

## 1. Przeznaczenie

Data: 2026-09-30. `aquasec/trivy image --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed`
(logi: `logs/security/trivy/*.txt`). W kontroli lokalnej wydań ta sama komenda z `--exit-code 1` blokuje wydanie (decyzja o wydaniach bez GitHub Actions).

---

## 2. Pierwszy skan

| Obraz | High | Critical | Źródło |
|---|---|---|---|
| accounts, control-plane, assistant, admin-api, web, account-center, admin | 7 | 0 | npm i corepack dołączone do `node:24-bookworm-slim` (`tar`, `undici`, `ip-address` w `/usr/local/lib/node_modules/npm`) |
| stalwart-init (na bazie `stalwartlabs/stalwart:v0.16.24`, Debian 13) | 6 | 0 | OpenSSL 3.5.7-1~deb13u2 (CVE-2026-75804, CVE-2026-84782; poprawka w deb13u3) |

Żaden z pakietów npm nie jest używany w czasie działania — usługi uruchamia sam `node`.

---

## 3. Poprawki

- Obrazy Node: etap końcowy usuwa npm, npx i corepack (`rm -rf /usr/local/lib/node_modules/{npm,corepack}`).
- `stalwart-init`: `apt-get install --only-upgrade libssl3t64 openssl openssl-provider-legacy` jako root,
  potem `USER stalwart`. Ten sam obraz uruchamia serwer Stalwart w Compose (ADR-0026), więc
  poprawka obejmuje też serwer.

---

## 4. Wynik po poprawkach

| Obraz | High | Critical |
|---|---|---|
| accounts, control-plane, assistant, admin-api, stalwart-init | 0 | 0 |
| web, account-center, admin | 0 | 0 |

---

*Koniec dokumentu. Skan trivy — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl*
