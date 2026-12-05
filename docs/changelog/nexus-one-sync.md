<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/changelog/nexus-one-sync.md -->
<!-- Responsibility:   Documents nexus-one-sync.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Dziennik zmian

Wpisy prowadzi się ręcznie na podstawie historii commitów w konwencji Conventional Commits.

## 1.0.0 (niewydane)

### Dodano

- Fasada OAuth/Gaia dla Chromium z wymianą tokenu Nexus Home (RFC 8693) i odnowieniem tokenu; punkt JWKS z kluczami Ed25519 ([Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](../adr/nexus-one/0019-browser-authentication.md)).
- Serwer protokołu Chromium Sync z szyfrowaniem end-to-end hasłem synchronizacji ([Serwer protokołu Chromium Sync z szyfrowaniem end-to-end](../adr/nexus-one/0005-sync-protocol-server.md)).
- Plan konta odczytywany z Nexus Home i limity Sync ([Serwer Sync](../architecture/nexus-one/sync.md)).
- Natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home ([Natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home](../adr/nexus-one/0070-immediate-account-erasure.md)) oraz odbiór wylogowania kanałem zwrotnym
  ([Odbiorca wylogowania jednokrotnego (back-channel logout) w Sync](../adr/nexus-one/0063-backchannel-logout-receiver-in-sync.md)).

### Zmienione

- Token Home konta usuniętego w Nexus Home dostaje 401 `token_revoked` (nie 403 `account_not_linked`) od chwili przyjęcia usunięcia (`POST /wewnetrzne/konta/{sub}/usun` albo zdarzenie `konto_usuniete`), także gdy konto nigdy nie logowało się do Nexus One; token, który Home odrzuca (`/api/dostep/ja` 401), dostaje 401 przed sprawdzeniem powiązania konta.
- Kopia definicji protokołu Chromium Sync i wygenerowane klasy odświeżone do Chromium 157.0.8103.78 (nowy plik `tab_context_container_access_token.proto`, nowe pola opcjonalne, `entity_suppression_key` i `context_token` oznaczone jako wycofane); `scripts/sync-proto.sh` czyta wersję z `chrome/VERSION` zatwierdzonego w drzewie (nakładka zmienia `PATCH`) i formatuje klasy Prettierem.
- Kopia definicji protokołu Chromium Sync i wygenerowane klasy odświeżone do Chromium 156.0.8078.25 (nowe pola opcjonalne i nowy plik specyfikacji; `autofill_offer` i `web_apk` oznaczone jako wycofane przez Chromium) ([Przejście na Chromium 156.0.8078.25](../adr/nexus-one/0073-chromium-156.md)).

### Usunięto

- Rejestracja, logowanie hasłem, MFA, tożsamości zewnętrzne, subskrypcje i portal webowy: konta prowadzi wyłącznie Nexus Home ([Konta wyłącznie w Nexus Home](../adr/nexus-one/0051-accounts-only-in-nexus-home.md)).
- Panel rodzica i filtr treści dostarczany przez Sync: rodziny i zasady prowadzi Nexus ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](../adr/nexus-one/0059-families-and-organisations-in-nexus.md)); stare trasy odpowiadają 410.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
