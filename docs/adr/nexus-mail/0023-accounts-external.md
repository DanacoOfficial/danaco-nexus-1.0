<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0023-accounts-external.md -->
<!-- Responsibility:   Documents 0023-accounts-external.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0023: Konta pocztowe innych dostawców (IMAP/SMTP)

- Status: unieważniona przez ADR-0070 (webmail obsługuje konta zewnętrzne przez serwer; wymóg zlecenia z fazy wielokontowości)
- Data: 2026-09-30
- Faza: wielokontowość

## Kontekst

Faza wielokontowości wymaga obsługi wielu kont w jednym kliencie. Konta Nexus Mail i skrzynki udostępnione przez
innych użytkowników działają przez JMAP (sesja ogłasza je jako `accounts`, sprawdzone E2E w
`tests/e2e/shared-mailbox.spec.ts`). Konta u innych dostawców (Gmail, Outlook, dowolny IMAP) nie
mówią JMAP. Przeglądarka nie otworzy połączenia IMAP ani SMTP, więc webmail potrzebowałby
proxy po stronie serwera, które przechowywałoby hasła lub tokeny OAuth cudzych kont.

## Rozważane warianty

1. **Proxy IMAP i JMAP po stronie Nexus** — webmail widzi konto zewnętrzne jak kolejne konto JMAP.
   Wymaga przechowywania poświadczeń cudzych dostawców (hasła aplikacji, tokeny OAuth z odnawianiem),
   ciągłej synchronizacji i odpowiedzialności za bezpieczeństwo tych poświadczeń; rozszerza powierzchnię
   ataku serwera i zakres RODO (przetwarzanie poczty spoza usługi).
2. **Import/pobieranie przez Stalwarta (fetch)** — okresowe ściąganie poczty z konta zewnętrznego do
   skrzynki Nexus. Wysyłka nadal przez Nexus, więc nadawca nie jest serwerem dostawcy (SPF/DMARC
   domeny zewnętrznej zawiodą).
3. **Konta zewnętrzne tylko w klientach natywnych (desktop Tauri, mobile Expo)** — aplikacje natywne
   łączą się z IMAP/SMTP bezpośrednio z urządzenia; poświadczenia zostają w bezpiecznym magazynie
   systemu (Keychain, Credential Manager, Android Keystore), serwer Nexus ich nie widzi.

## Decyzja

Wariant 3. Webmail obsługuje konta Nexus i skrzynki udostępnione (JMAP). Konta innych dostawców
obsługują klienci natywni z fazy klientów desktop i mobile, łącząc się bezpośrednio; serwer Nexus nie przechowuje poświadczeń
cudzych kont. Wspólna skrzynka odbiorcza łączy konta dostępne w danym kliencie.

## Konsekwencje

- Brak nowych sekretów po stronie serwera i brak przetwarzania cudzej poczty przez infrastrukturę Nexus.
- Klienci natywni potrzebują modułu IMAP/SMTP (faza klientów desktop i mobile) obok `@nexus-mail/jmap-client`; model danych
  `@nexus-mail/domain` musi być niezależny od protokołu.
- Użytkownik webmaila nie zobaczy kont zewnętrznych w przeglądarce — komunikowane w interfejsie
  i dokumentacji użytkownika (faza dokumentacji i walidacji końcowej).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
