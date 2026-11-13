# Decyzje architektoniczne Nexus Home

## Cel

Zapis decyzji projektowych Nexus Home. Numery nadaje koordynator. Numery 0008 i 0009 nie zostały użyte.

## Kto korzysta

Zespół Nexus Home (programiści i agenci).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `0001-second-factor-and-passkeys.md` | aplikacja uwierzytelniająca, klucze dostępu, trwałe limity prób, captcha, `prompt`/`acr`/`amr` | zespół (git) | tak |
| `0002-additional-messages-behind-switch.md` | wiadomości „plan wznowiony” i „nowe logowanie” przygotowane, domyślnie wyłączone | zespół (git) | tak |
| `0003-back-channel-single-logout.md` | nadawca wylogowania jednokrotnego (back-channel), kolejka z ponowieniami | zespół (git) | tak |
| `0004-browser-sessions-and-security-log.md` | lista i odwołanie sesji, dziennik bezpieczeństwa konta | zespół (git) | tak |
| `0005-external-account-login.md` | logowanie Google i Microsoft z drugim składnikiem | zespół (git) | tak |
| `0006-organization-saml-configuration-without-receiver.md` | SAML organizacji: konfiguracja i metadane, odbiór wyłączony | zespół (git) | tak |
| `0007-stripe-events-by-uuid-and-customer-only.md` | zdarzenia Stripe tylko po UUID konta i zapisanym kliencie | zespół (git) | tak |
| `0010-account-address-is-nexus-mail-mailbox.md` | rejestracja z adresem `@nexus.mail.pl`, wyborem planu i skrzynką zakładaną przez Mail; `prompt=create` | zespół (git) | tak |
| `0011-account-events-to-applications.md` | webhook zdarzeń konta (usunięcie, dane ponad plan) z trwałą kolejką | zespół (git) | tak |
| `0012-immediate-account-deletion.md` | usunięcie konta bez karencji, koniec subskrypcji w Stripe | zespół (git) | tak |
| `0013-unpaid-30-day-data-retention.md` | brak opłaty: 30 dni zachowania danych, potem dane ponad plan bezpłatny | zespół (git) | tak |
| `0014-block-messages-enabled-by-default.md` | wiadomości o blokadzie i odblokowaniu konta wychodzą domyślnie | zespół (git) | tak |
| `0016-net-prices-and-gross-amount-to-stripe.md` | Stripe Tax wyłączony, VAT ze stawki z konfiguracji, ceny brutto w Stripe, ekran potwierdzenia kwoty brutto | zespół (git) | tak |
| `0017-subscription-migration-to-gross-prices.md` | polecenie `subskrypcje-brutto`: ceny brutto i przeniesienie subskrypcji ze Stripe Tax, kolejność z wdrożeniem | zespół (git) | tak |
| `0019-funnel-in-home-administration.md` | zdarzenia lejka bez danych osoby, panel `/administracja` i polecenie `lejek`, dostęp z listy administratorów | zespół (git) | tak |
| `0020-anthropic-as-model-provider-without-agreement-reference.md` | Anthropic opisany jako dostawca modelu, pole zgody bez jego umowy | zespół (git) | tak |
| `0018-processing-agreements-at-account-creation.md` | jedno pole akceptacji warunków usługi z umowami powierzenia (Google, Stripe, OVH; Anthropic jako dostawca modelu — ADR-0020), dwa wpisy w rejestrze zgód | zespół (git) | tak |
| `0015-starter-accounts-and-guest-pro-plan.md` | ukryty plan `pro_goscinny`, polecenie `konta-startowe`, hasło początkowe i wymuszona zmiana hasła | zespół (git) | tak |

## Sprzątanie

Decyzji nie usuwa się; zmianę zapisuje nowy dokument ze statusem „zastępuje”.
