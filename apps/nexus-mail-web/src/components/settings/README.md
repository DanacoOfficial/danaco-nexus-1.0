<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-web/src/components/settings/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Ustawienia w webmailu

## Cel

Strona ustawień (`#/settings/<sekcja>`): lista sekcji po lewej (menu rozwijane na wąskim ekranie) i treść sekcji. Sekcje w kolejności listy: Wygląd i układ, Wysyłanie, Tożsamości i podpisy, Kategorie, Foldery, Szablony, Reguły, Nieobecność, Skróty, Kalendarz, Strony rezerwacji, Delegowanie dostępu, Powiadomienia, Hasła aplikacji, Podłącz inny program, Konta zewnętrzne (gdy włączone), Praca offline i Szyfrowanie.

## Kto korzysta

Powłoka `../mail-app.tsx`; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `settings-page.tsx` | strona: nawigacja po sekcjach i osadzanie paneli | zespół (git) | tak |
| `context.ts` | wspólny kontekst sekcji (ustawienia, kontrolery) | zespół (git) | tak |
| `appearance-section.tsx` | motyw, gęstość listy, układ czytnika, język | zespół (git) | tak |
| `sending-section.tsx` | okno cofnięcia wysyłki i potwierdzenie odczytu | zespół (git) | tak |
| `identities-section.tsx`, `templates-section.tsx`, `categories-section.tsx` | tożsamości z podpisem, szablony, kategorie z kolorem | zespół (git) | tak |
| `shortcuts-section.tsx` | własne skróty klawiszowe i konflikty | zespół (git) | tak |
| `delegation-section.tsx` | delegowanie dostępu do skrzynki (ADR-0054) | zespół (git) | tak |
| `calendar-section.tsx`, `booking-section.tsx` | ustawienia kalendarza i strony rezerwacji | zespół (git) | tak |
| `connect-section.tsx` | adresy IMAP, SMTP, CalDAV i CardDAV dla innych programów | zespół (git) | tak |
| `external-accounts-section.tsx` | konta u innych dostawców | zespół (git) | tak |
| `notifications-section.tsx`, `offline-section.tsx` | powiadomienia i praca bez połączenia | zespół (git) | tak |
| `crypto-section.tsx` | szyfrowanie wiadomości: klucze, kopia klucza, klucze rozmówców (ADR-0096 do 0099) | zespół (git) | tak |
| `*.test.tsx` | testy sekcji | zespół (git) | tak |

Sekcje Reguły, Nieobecność, Hasła aplikacji i Foldery to panele z `..` (`rules-panel.tsx`, `vacation-panel.tsx`, `app-passwords-panel.tsx`, `folder-manager.tsx`) osadzone w stronie.

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
