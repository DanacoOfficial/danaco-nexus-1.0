<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Decyzje architektoniczne Nexus Home

## Cel

Zapis decyzji projektowych Nexus Home. Numery nadaje koordynator. Numery 0008 i 0009 nie zostały użyte.

## Kto korzysta

Zespół Nexus Home (programiści i agenci).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `0001-second-factor-and-access-keys.md` | aplikacja uwierzytelniająca, klucze dostępu, trwałe limity prób, captcha, `prompt`/`acr`/`amr` | zespół (git) | tak |
| `0002-messages-additional-for-switch.md` | wiadomości „plan wznowiony” i „nowe logowanie” przygotowane, domyślnie wyłączone | zespół (git) | tak |
| `0003-logout-single-backoffice.md` | nadawca wylogowania jednokrotnego (back-channel), kolejka z ponowieniami | zespół (git) | tak |
| `0004-sessions-browser-and-log-security.md` | lista i odwołanie sesji, dziennik bezpieczeństwa konta | zespół (git) | tak |
| `0005-login-account-external.md` | logowanie Google i Microsoft z drugim składnikiem | zespół (git) | tak |
| `0006-saml-organization-configuration-without-acceptance.md` | SAML organizacji: konfiguracja i metadane, odbiór wyłączony | zespół (git) | tak |
| `0007-events-stripe-only-after-uuid-and-client.md` | zdarzenia Stripe tylko po UUID konta i zapisanym kliencie | zespół (git) | tak |
| `0010-address-accounts-is-mailbox-nexus-mail.md` | rejestracja z adresem `@nexus.mail.pl`, wyborem planu i skrzynką zakładaną przez Mail; `prompt=create` | zespół (git) | tak |
| `0011-events-accounts-to-app.md` | webhook zdarzeń konta (usunięcie, dane ponad plan) z trwałą kolejką | zespół (git) | tak |
| `0012-immediate-deletion-accounts.md` | usunięcie konta bez karencji, koniec subskrypcji w Stripe | zespół (git) | tak |
| `0013-missing-fees-30-days-behavior-data.md` | brak opłaty: 30 dni zachowania danych, potem dane ponad plan bezpłatny | zespół (git) | tak |
| `0014-messages-about-lock-default-enabled.md` | wiadomości o blokadzie i odblokowaniu konta wychodzą domyślnie | zespół (git) | tak |
| `0016-prices-net-and-amount-gross-to-stripe.md` | Stripe Tax wyłączony, VAT ze stawki z konfiguracji, ceny brutto w Stripe, ekran potwierdzenia kwoty brutto | zespół (git) | tak |
| `0017-move-subscription-on-prices-gross.md` | polecenie `subskrypcje-brutto`: ceny brutto i przeniesienie subskrypcji ze Stripe Tax, kolejność z wdrożeniem | zespół (git) | tak |
| `0019-funnel-in-administration-home.md` | zdarzenia lejka bez danych osoby, panel `/administracja` i polecenie `lejek`, dostęp z listy administratorów | zespół (git) | tak |
| `0020-anthropic-as-provider-model-without-appeals-to-contract.md` | Anthropic opisany jako dostawca modelu, pole zgody bez jego umowy | zespół (git) | tak |
| `0021-program-accounts.md` | program kont jako osobny element: token tylko tożsamości, pakiet `nexus_accounts`, własna baza, usługa na koncie `danaco-nexus-auth` | zespół (git) | tak |
| `0018-contract-processing-agreement-at-creating-accounts.md` | jedno pole akceptacji warunków usługi z umowami powierzenia (Google, Stripe, OVH; Anthropic jako dostawca modelu — ADR-0020), dwa wpisy w rejestrze zgód | zespół (git) | tak |
| `0015-accounts-starter-and-plan-pro-guest.md` | ukryty plan `pro_goscinny`, polecenie `konta-startowe`, hasło początkowe i wymuszona zmiana hasła | zespół (git) | tak |

## Sprzątanie

Decyzji nie usuwa się; zmianę zapisuje nowy dokument ze statusem „zastępuje”.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
