<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/security/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Bezpieczeństwo — raport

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
| **Tytuł** | Bezpieczeństwo — raport |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Zbiera stan skanów bezpieczeństwa, zabezpieczenia łańcucha dostaw i zasady bezpieczeństwa zapisane w kodzie Nexus Mail. |
| **Zakres** | stan i wyniki skanów, łańcuch dostaw, zasady w kodzie, szyfrowanie poczty |
| **Poza zakresem** | model zagrożeń — [STRIDE](stride.md); macierz wymagań — [ASVS](asvs-5.0-l2.md); konta, drugi składnik i captcha — Nexus Home |
| **Dokument nadrzędny** | [Spis dokumentacji](../README.md) |
| **Dokumenty powiązane** | [STRIDE](stride.md) · [ASVS](asvs-5.0-l2.md) · Rejestr blokad · [Architektura](../architecture/README.md) |
| **Źródła normatywne** | `skany/` · [ADR-0095](../../../adr/nexus-mail/0095-scans-in-checks-releases.md) · kod w `serwer/`, `asystent/`, `administracja/`, `aplikacja/` |
| **Zasada nadrzędna** | Wynik skanu sprzed zmiany kodu nie dowodzi stanu obecnego. |

---

## Spis treści

1. [Stan skanów](#1-stan-skanów)
2. [Model zagrożeń i wymagania](#2-model-zagrożeń-i-wymagania)
3. [Skany](#3-skany)
4. [Zabezpieczenia łańcucha dostaw](#4-zabezpieczenia-łańcucha-dostaw)
5. [Zasady w kodzie](#5-zasady-w-kodzie)

---

## 1. Stan skanów

Wyniki skanów z 2026-09-30 (kod, zależności, obrazy, konfiguracja usług) opisują stan sprzed [ADR-0031](../../../adr/nexus-mail/0031-accounts-nexus-home.md) i [ADR-0070](../../../adr/nexus-mail/0070-accounts-external-in-plane-control.md) do
[ADR-0074](../../../adr/nexus-mail/0074-broker-notifications-push.md) i nie dowodzą stanu obecnego. Lokalna kontrola wydań (`infrastruktura/tools/nexus/release-checks/aplikacja.sh`) ma przygotowane skany gitleaks, osv-scanner
i trivy za przełącznikiem `DANACO_NEXUS_1_MAIL_WITHOUT_SCANS` ([ADR-0095](../../../adr/nexus-mail/0095-scans-in-checks-releases.md)); żaden etap realizacji ich nie uruchamia, więc aktualnego wyniku nie ma. Kod zmieniony po 2026-09-30
wymaga nowego skanu przed uznaniem tabeli skanów za aktualną.

---

## 2. Model zagrożeń i wymagania

| Dokument | Treść |
|---|---|
| [STRIDE](stride.md) | zagrożenia dla wszystkich granic zaufania |
| [OWASP ASVS 5.0 poziom 2](asvs-5.0-l2.md) | macierz wymagań z odwołaniami do kodu i testów |

---

## 3. Skany

| Narzędzie | Zakres | Wynik | Raport |
|---|---|---|---|
| Semgrep | kod wszystkich repozytoriów | poprawione: pełny znacznik AES-GCM w usłudze kont (usuniętej, [ADR-0031](../../../adr/nexus-mail/0031-accounts-nexus-home.md)) i BFF | semgrep |
| CodeQL | `javascript-security-extended`, 6 repozytoriów | poprawione: DNS rebinding w proxy obrazów, 5 przypadków ReDoS; reszta fałszywie dodatnia | codeql |
| Trivy | 9 obrazów kontenerów | 0 High i Critical po usunięciu npm i podniesieniu OpenSSL | trivy |
| testssl.sh | SMTP, IMAP, POP3, HTTPS Stalwarta | tylko uwagi o certyfikacie deweloperskim | testssl |
| OWASP ZAP | webmail, Account Center, portal | poprawione CSP dla ikon | zap |
| Test open relay | MX i submission | brak przekazywania | open-relay |

Semgrep (`--config auto`) na kodzie zasad organizacji (`admin-api`, portal) 2026-09-30: 0 uwag; Semgrep wymaga `HOME=$TMPDIR`, bo katalog domowy jest zamknięty do zapisu.

---

## 4. Zabezpieczenia łańcucha dostaw

| Zabezpieczenie | Zapis |
|---|---|
| pnpm | `minimumReleaseAge` 1 doba, `blockExoticSubdeps`, `trustPolicy: no-downgrade`, jawne `allowBuilds` |
| Obrazy | bazowe przypięte do skrótu ([ADR-0092](../../../adr/nexus-mail/0092-password-valkey-and-images-after-shortcut.md)); obrazy usług budowane lokalnie przez `build.sh nexus-mail` na serwerze produkcyjnym; `stalwart-cli` pobierane z weryfikacją SHA-256 |
| Brak CI | nie ma GitHub Actions, podpisu cosign ani ochrony gałęzi jako kodu: repozytorium nie ma zdalnego, a wydania przechodzą przez lokalną kontrolę ([ADR-0038](../../../adr/nexus-mail/0038-check-local-instead-ci.md)) |

---

## 5. Zasady w kodzie

| Zasada | Zapis |
|---|---|
| Błędy API | format RFC 9457, bez szczegółów wewnętrznych; logi JSON bez treści wiadomości i danych osobowych |
| Sekrety | wyłącznie jako pliki (`*_FILE`), konfiguracja walidowana schematem przy starcie |
| Dane wrażliwe w spoczynku | poświadczenia kont zewnętrznych i sesje BFF szyfrowane AES-256-GCM z pełnym znacznikiem |
| Szyfrowanie poczty | dysk serwera nie jest szyfrowany; poczta jest szyfrowana kluczem osoby na jej życzenie ([ADR-0082](../../../adr/nexus-mail/0082-encryption-mail-on-zyczenie-people.md)) |
| Zabezpieczenia przed nadużyciem | limity żądań 429 ([ADR-0081](../../../adr/nexus-mail/0081-limits-pace-tasks-and-address-client.md)), dziennik niepowodzeń logowania serwera poczty ([ADR-0093](../../../adr/nexus-mail/0093-log-security-server-mail.md)), hasło Valkey z pliku i obrazy po skrócie ([ADR-0092](../../../adr/nexus-mail/0092-password-valkey-and-images-after-shortcut.md)); poczta bez limitów zależnych od planu ([ADR-0101](../../../adr/nexus-mail/0101-mail-without-limits-plan.md)) |
| Asystent | treść wiadomości trafia do modeli jako dane (blok z losowym znacznikiem); akcje wymagają potwierdzenia użytkownika; korpus prompt injection w testach |
| HTML wiadomości | sanityzacja DOMPurify, obrazy zdalne przez proxy z blokadą sieci prywatnych (sprawdzanie adresu w chwili połączenia) i CSP |
| Usunięcie konta | dane osoby usuwane od razu ([ADR-0102](../../../adr/nexus-mail/0102-deletion-accounts-home.md)) |

---

*Koniec dokumentu. Bezpieczeństwo — raport — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
