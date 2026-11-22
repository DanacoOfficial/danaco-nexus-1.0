<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Decyzje architektoniczne Nexus Home

## Cel

Zapis decyzji projektowych Nexus Home. Numery nadaje koordynator. Numery 0008 i 0009 nie zostały użyte.

## Kto korzysta

Zespół Nexus Home (programiści i agenci).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `0001-drugi-skladnik-i-klucze-dostepu.md` | aplikacja uwierzytelniająca, klucze dostępu, trwałe limity prób, captcha, `prompt`/`acr`/`amr` | zespół (git) | tak |
| `0002-wiadomosci-dodatkowe-za-przelacznikiem.md` | wiadomości „plan wznowiony” i „nowe logowanie” przygotowane, domyślnie wyłączone | zespół (git) | tak |
| `0003-wylogowanie-jednokrotne-zaplecza.md` | nadawca wylogowania jednokrotnego (back-channel), kolejka z ponowieniami | zespół (git) | tak |
| `0004-sesje-przegladarki-i-dziennik-bezpieczenstwa.md` | lista i odwołanie sesji, dziennik bezpieczeństwa konta | zespół (git) | tak |
| `0005-logowanie-kontem-zewnetrznym.md` | logowanie Google i Microsoft z drugim składnikiem | zespół (git) | tak |
| `0006-saml-organizacji-konfiguracja-bez-odbioru.md` | SAML organizacji: konfiguracja i metadane, odbiór wyłączony | zespół (git) | tak |
| `0007-zdarzenia-stripe-wylacznie-po-uuid-i-kliencie.md` | zdarzenia Stripe tylko po UUID konta i zapisanym kliencie | zespół (git) | tak |
| `0010-adres-konta-jest-skrzynka-nexus-mail.md` | rejestracja z adresem `@nexus.mail.pl`, wyborem planu i skrzynką zakładaną przez Mail; `prompt=create` | zespół (git) | tak |
| `0011-zdarzenia-konta-do-aplikacji.md` | webhook zdarzeń konta (usunięcie, dane ponad plan) z trwałą kolejką | zespół (git) | tak |
| `0012-natychmiastowe-usuniecie-konta.md` | usunięcie konta bez karencji, koniec subskrypcji w Stripe | zespół (git) | tak |
| `0013-brak-oplaty-30-dni-zachowania-danych.md` | brak opłaty: 30 dni zachowania danych, potem dane ponad plan bezpłatny | zespół (git) | tak |
| `0014-wiadomosci-o-blokadzie-domyslnie-wlaczone.md` | wiadomości o blokadzie i odblokowaniu konta wychodzą domyślnie | zespół (git) | tak |
| `0016-ceny-netto-i-kwota-brutto-do-stripe.md` | Stripe Tax wyłączony, VAT ze stawki z konfiguracji, ceny brutto w Stripe, ekran potwierdzenia kwoty brutto | zespół (git) | tak |
| `0017-przeniesienie-subskrypcji-na-ceny-brutto.md` | polecenie `subskrypcje-brutto`: ceny brutto i przeniesienie subskrypcji ze Stripe Tax, kolejność z wdrożeniem | zespół (git) | tak |
| `0019-lejek-w-administracji-home.md` | zdarzenia lejka bez danych osoby, panel `/administracja` i polecenie `lejek`, dostęp z listy administratorów | zespół (git) | tak |
| `0020-anthropic-jako-dostawca-modelu-bez-odwolania-do-umowy.md` | Anthropic opisany jako dostawca modelu, pole zgody bez jego umowy | zespół (git) | tak |
| `0021-program-kont.md` | program kont jako osobny element: token tylko tożsamości, pakiet `nexus_accounts`, własna baza, usługa na koncie `danaco-nexus-auth` | zespół (git) | tak |
| `0018-umowy-powierzenia-przy-zakladaniu-konta.md` | jedno pole akceptacji warunków usługi z umowami powierzenia (Google, Stripe, OVH; Anthropic jako dostawca modelu — ADR-0020), dwa wpisy w rejestrze zgód | zespół (git) | tak |
| `0015-konta-startowe-i-plan-pro-goscinny.md` | ukryty plan `pro_goscinny`, polecenie `konta-startowe`, hasło początkowe i wymuszona zmiana hasła | zespół (git) | tak |

## Sprzątanie

Decyzji nie usuwa się; zmianę zapisuje nowy dokument ze statusem „zastępuje”.
