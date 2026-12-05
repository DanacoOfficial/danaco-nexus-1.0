<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# dokumentacja

## Cel

Dokumentacja Nexus Home zgodna z kodem gałęzi `main` i z rejestrem decyzji właściciela: konta i sesje, dostawca OIDC, integracja aplikacji, drugi składnik, poczta systemowa, rodzina i organizacja, plany i płatności, runbook administratora oraz decyzje architektoniczne.

## Kto korzysta

Zespół Nexus Home, wykonawcy innych części platformy (integracja aplikacji), administrator (runbook), kontrola wydań.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `accounts-and-sessions.md` | konto jako adres `@nexus.mail.pl`, rejestracja, sesje, zgody, dane nabywcy, zmiana adresu, eksport, usunięcie, blokada, hasło początkowe | zespół (git) | tak |
| `oidc.md` | dostawca OIDC: trasy, klienci, zakresy, tokeny, klucze, wylogowanie jednokrotne, `acr`/`amr`, `prompt=create` | zespół (git) | tak |
| `integration-app.md` | dodanie aplikacji, pytanie o dostęp i plan, rozliczenie kredytów, zdarzenia konta do aplikacji | zespół (git) | tak |
| `second-factor.md` | aplikacja uwierzytelniająca, kody zapasowe, klucze dostępu, trwałe limity prób, captcha | zespół (git) | tak |
| `mail-system.md` | wiadomości systemowe kont: kolejka, szablony, wyzwalacze, wiadomość o zmianie dokumentów | zespół (git) | tak |
| `family-company.md` | panel konta: rodzina, organizacja i dane Sync Nexus One | zespół (git) | tak |
| `runbook.md` | czynności administratora: klucze, kolejki, konta, konta startowe, dokumenty, raport marży, kontrole | zespół (git) | tak |
| `payments/` | plany i płatności: subskrypcje Stripe, kredyty, limity planów, raport marży | zespół (git) | tak |
| `adr/` | decyzje architektoniczne Nexus Home | zespół (git) | tak |

## Sprzątanie

Dokument nieaktualny poprawia się albo usuwa (`git rm`) razem z wpisem w wykazie; szkiców i notatek roboczych tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
