# Nexus Mail — Skan Semgrep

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
| **Tytuł** | Skan Semgrep |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Zapisuje wynik skanu Semgrep kodu z 2026-09-30 i wykonane poprawki. |
| **Zakres** | reguły, znaleziska, wyjątek polityki zaufania |
| **Poza zakresem** | aktualny stan po zmianach kodu od 2026-09-30 — wymaga nowego skanu; zestawienie skanów — [Bezpieczeństwo](../README.md) |
| **Dokument nadrzędny** | [Bezpieczeństwo](../README.md) |
| **Dokumenty powiązane** | [Bezpieczeństwo](../README.md) · [STRIDE](../stride.md) · [ASVS](../asvs-5.0-l2.md) |
| **Źródła normatywne** | surowe wyniki poza repozytorium |
| **Zasada nadrzędna** | Wynik dotyczy stanu kodu z dnia skanu (nazwy repozytoriów w tabelach są historyczne, sprzed konsolidacji do jednego repozytorium). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Wyjątek polityki zaufania](#2-wyjątek-polityki-zaufania)

---

## 1. Przeznaczenie

Reguły: `p/typescript`, `p/owasp-top-ten`, `p/secrets` (dla `nexus-mail` także `p/react`); bez testów,
`node_modules`, buildów. Surowe wyniki: `logs/security/semgrep-*.json`.

| Repozytorium | Znaleziska | Działanie |
|---|---|---|
| `nexus-mail-accounts` | **ERROR** `gcm-no-tag-length` (`src/crypto/secret-box.ts`) | poprawione: deszyfrowanie wymaga 16-bajtowego znacznika GCM; test ze skróconym znacznikiem |
| `nexus-mail` (BFF) | ten sam wzorzec w `packages/bff/src/crypto.ts` (znaleziony przeglądem po powyższym) | poprawione tak samo; test w `apps/web` |
| dawne pliki GitHub Actions | WARNING `github-actions-mutable-action-tag` | dotyczyło plików przepływów pracy GitHub Actions; pliki usunięte (decyzja o wydaniach bez GitHub Actions), nie ma już czego przypinać |
| wszystkie Node | MEDIUM `pnpm-minimum-release-age`, `pnpm-block-exotic-sub-dependencies`, `pnpm-trust-policy` | dopisane do `pnpm-workspace.yaml`: `minimumReleaseAge: 1440`, `blockExoticSubdeps: true`, `trustPolicy: no-downgrade` |

---

## 2. Wyjątek polityki zaufania

`trustPolicy: no-downgrade` odrzuca `why-is-node-running@3.2.2` (zależność deweloperska vitest):
wersja nie ma atestacji pochodzenia, którą miały wcześniejsze. Pakiet działa wyłącznie w testach
(diagnostyka otwartych uchwytów), wersja jest przypięta sumą kontrolną w pliku lock; wpisany do
`trustPolicyExclude` z komentarzem. Przy aktualizacji vitest wyjątek zostanie usunięty, jeśli nowa wersja
odzyska atestację. W monorepo klientów to samo dotyczy `semver@6.3.1` (Babel przez Expo, tylko czas
budowania; wersja starsza niż atestacje npm).

Wynik po poprawkach: brak High/Critical/ERROR.

---

*Koniec dokumentu. Skan Semgrep — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl*
