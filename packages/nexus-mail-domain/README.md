<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-domain/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# @nexus-mail/domain

## Cel

Model domenowy poczty wspólny dla wszystkich klientów Nexus Mail: czyste funkcje bez wejścia i wyjścia, które działają tak samo w przeglądarce, w desktopie i w aplikacji mobilnej. Obejmuje adresy i odpowiedzi, wyszukiwanie z operatorami, reguły Sieve, oczyszczanie HTML wiadomości, kategorie i odłożenie, ochronę wiadomości (szyfrowanie i podpis), kalendarz (powtarzanie, strefy, zaproszenia iTIP, strony rezerwacji), kontakty (vCard, CSV, duplikaty) oraz adres rejestracji konta Nexus Home.

## Kto korzysta

- pakiety `client-core`, `sync`, `bff` i aplikacje `apps/nexus-mail-web`, `apps/nexus-mail-desktop`, `apps/nexus-mail-mobile`;
- programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `package.json` | nazwa `@nexus-mail/domain`, zależności `@nexus-mail/jmap-client` i `dompurify` | zespół (git) | tak |
| `tsconfig.json`, `tsconfig.build.json` | sprawdzanie typów i budowa do `dist/` | zespół (git) | tak |
| `src/` | kod pakietu; opis w [src/README.md](src/README.md) | zespół (git) | tak |
| `dist/` | wynik budowy | `tsc` | nie, nie wchodzi do gita |

## Rejestracja konta z aplikacji

Aplikacje nie mają własnej rejestracji i nie zakładają skrzynki (decyzje 33 i 34, ADR-0108). Funkcja `registrationUrl` buduje z adresu żądania logowania adres strony rejestracji Nexus Home (`/create-account?next=…`), do której wraca się po założeniu konta. Gdy `next` przekracza 500 znaków (granica Home), funkcja zwraca adres samej strony rejestracji, a osoba loguje się zwykłym przyciskiem.

## Polecenia

```bash
pnpm --filter @nexus-mail/domain build
pnpm --filter @nexus-mail/domain typecheck
```

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Katalog `dist/` odtwarza się budową.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
