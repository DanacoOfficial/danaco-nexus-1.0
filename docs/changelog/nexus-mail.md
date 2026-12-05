<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/changelog/nexus-mail.md -->
<!-- Responsibility:   Documents nexus-mail.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: SemVer.

## [Unreleased]

### Added

- Znak Nexus Mail „Wysyłka” w palecie „Głębia” (zatwierdzony przez właściciela 12.10.2026) i generator zasobów (logo, ikony Windows, macOS, Linux,
  Android, iOS, PWA, BIMI SVG Tiny PS); kierunki odrzucone z wcześniejszych rund zostają jako historia wyboru.
- Tokeny design systemu w formacie W3C z czterema motywami i automatycznym testem kontrastu.
- Webmail: logowanie OIDC przez BFF, lista wiadomości zwinięta do wątków, czytnik z wątkiem i
  bezpiecznym renderowaniem HTML, redaktor z podpisami, załącznikami (z ponawianiem), cofaniem i
  planowaniem wysyłki, odpowiedź automatyczna, reguły wiadomości (Sieve), skróty klawiszowe.
- Account Center: skrzynki, aliasy, grupy i domeny własne z kreatorem DNS.
- Scenariusze E2E Playwright na żywym stosie (Stalwart, Nexus Accounts, płaszczyzna sterowania).
- Panele (W3): znak i ikony karty w Account Center i panelu administratora (`pnpm sync-brand`), potwierdzenia
  operacji nieodwracalnych w oknie (`ConfirmAction`), karty sekcji panelu zgodne z WAI-ARIA, ekran błędu logowania bez surowego kodu,
  odmiana liczebników i rozmiary z `@nexus-mail/i18n`, `Tabs` pionowe, natywna lista wiadomości, skrypt motywu i `ConfirmAction` w systemie projektowym.
- Panele (W3, uzupełnienie): przyciski, pola i listy wyboru z systemu projektowego, wspólny `AppHeader`, `DnsRecordsView`, strona serwerowa
  zasobów znaku i tekst ekranu błędu logowania w pakietach; „Nowa skrzynka” w panelu znajduje konto po adresie e-mail; testy proxy paneli w pokryciu.
- Klienci (W2, bezpieczeństwo): szyfrowanie wiadomości OpenPGP (PGP/MIME, Autocrypt, WKD) i S/MIME w web, desktopie i telefonie przez
  `client-core` (szyfrowanie, podpis, weryfikacja, klucze z wymuszoną kopią, publikacja w katalogu kluczy, import `.p12`, wyszukiwanie w
  otwartych wiadomościach); kopia lokalna desktopu i telefonu zapieczętowana kluczem z pęku kluczy lub SecureStore; tokeny telefonu tylko na
  tym urządzeniu; CSP i uprawnienia produkcyjne desktopu bez adresów deweloperskich; limity BFF w webmailu (ADR-0096 do 0099).
- Account Center (W3, bezpieczeństwo): limity prób sprawdzania dostępności adresu i weryfikacji domen (429 z `Retry-After`), widżet CAPTCHA Turnstile
  przy zakładaniu skrzynki (klucz witryny z `GET /v1/me/captcha`, ADR-0094; token tylko przy zakładaniu, komunikat dla `captcha-unavailable`); panel: odnośnik do ustawień bezpieczeństwa konta w Nexus Home.
- Panele (runda 6): dziennik bezpieczeństwa serwera poczty w sekcji Audyt panelu administratora (okres, filtry, eksport CSV; ADR-0131); komponenty `Card`, `DataTable`, `LinkButton`, `SignInFailure` i `SkipLink` w systemie projektowym zamiast lokalnych klas paneli (ADR-0132).

### Removed

- Panele (W3, runda 2): Account Center nie zakłada skrzynki (konto Nexus Home jest skrzynką `@nexus.mail.pl`; odnośnik do rejestracji w Home, usunięte: formularz, sprawdzanie adresu, widżet CAPTCHA,
  ciasteczko urządzenia i limity zakładania, ADR-0105); panel administratora nie zakłada osobistych skrzynek (zostają wyszukiwanie i zarządzanie, skrzynki współdzielone, ADR-0106); panele bez limitów
  wysyłki, odbioru i miejsca zależnych od planu — zostaje retencja poczty (ADR-0107).
- Kierunek zapasowy `neutralny` znaku Nexus Mail; generator przyjmuje tylko kierunek zatwierdzony (ADR-0130).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
