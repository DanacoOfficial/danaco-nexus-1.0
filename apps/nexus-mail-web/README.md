<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-web/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Webmail Nexus Mail

## Cel

Webmail (Next.js, port 13100): poczta, kalendarz, zadania, kontakty, notatki, ustawienia i asystent Nexus w przeglądarce. Logowanie, sesję i połączenie z serwerem poczty obsługuje serwer aplikacji (BFF z pakietu `@nexus-mail/bff`); przeglądarka nie dostaje tokenów, tylko ciasteczko sesji.

## Kto korzysta

- osoby używające Nexus Mail w przeglądarce;
- programiści i agenci Nexus Mail oraz kontrola wydań Nexus Mail (obraz kontenera `docker build --build-arg APP=web .`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `package.json` | zależności i polecenia (`dev`, `build`, `start`, `typecheck`, `sync-brand`) | zespół (git) | tak |
| `next.config.ts` | konfiguracja Next.js: nagłówki bezpieczeństwa, pakiety transpilowane, obraz samodzielny (`NEXT_OUTPUT=standalone`) | zespół (git) | tak |
| `postcss.config.mjs` | konfiguracja stylów | zespół (git) | tak |
| `tsconfig.json`, `next-env.d.ts` | ustawienia typów; `next-env.d.ts` zawiera typy Next.js | zespół (git) | tak |
| `public/` | `sw.js` (powłoka aplikacji do startu bez sieci), `offline.html` i `offline.css` (strona bez połączenia); katalogi `icons/` i `brand/` powstają z polecenia `sync-brand` | zespół (git) | tak |
| `src/` | kod aplikacji; opis w [src/README.md](src/README.md) | zespół (git) | tak |
| `.next/` | wynik budowy Next.js | `next build` | nie, nie wchodzi do gita |

## Wejście, rejestracja i skrzynka

- Niezalogowana osoba widzi stronę powitalną z dwoma przyciskami: „Zaloguj się kontem Nexus” (`/auth/login`) i „Utwórz konto Nexus” (`/auth/register`).
- `/auth/register` rozpoczyna zwykłe logowanie OIDC, ale przekierowuje na stronę rejestracji Nexus Home (`/create-account?next=<żądanie logowania>`). Po rejestracji Home odsyła do żądania logowania, więc webmail loguje na nowe konto bez drugiego logowania (decyzje 33 i 34, ADR-0108).
- Webmail nie zakłada skrzynek. Adres konta `…@nexus.mail.pl` jest jednocześnie skrzynką, którą zakłada Home. Gdy skrzynka konta jeszcze powstaje, webmail pokazuje ekran „Przygotowujemy Twoją skrzynkę” z przyciskiem „Odśwież”.
- Poczta nie ma limitów wysyłania, odbioru ani zajętego miejsca widocznych w aplikacji (decyzja 37, ADR-0109). Zostają ograniczenie tempa żądań serwera aplikacji (ADR-0081) i największy rozmiar przesyłanego pliku.

## Znak

Znak „Wysyłka” w palecie „Głębia” (zatwierdzony zestaw `packages/nexus-mail-brand/assets/dispatch-depth/`) trafia do webmaila poleceniem `sync-brand` (uruchamianym przed `dev` i `build`):

- ikony karty (`favicon.svg` i wersja ciemna wybierane przez `prefers-color-scheme`, `favicon.ico`, ikona Apple, ikona przypiętej karty Safari) i ikony manifestu w `public/icons`; kolor ramki przeglądarki to pierwszy przystanek gradientu `#0C7A7E`;
- znak komponentu `Logo` i obraz podglądu odnośnika (Open Graph, Twitter) w `public/brand`;
- logo poziome 32 px w nagłówku (sam znak na wąskim ekranie), 48 px na ekranach powitalnym, logowania i „Przygotowujemy Twoją skrzynkę”;
- obrazy stopki wiadomości w `public/brand/email`: przycisk „Wstaw stopkę Nexus Mail” w podpisie tożsamości i w szablonie wstawia znak 52 px z podpisem „Wysłano z Nexus Mail”.

## Polecenia

```bash
pnpm --filter @nexus-mail/web dev        # 127.0.0.1:13100
pnpm --filter @nexus-mail/web build
pnpm --filter @nexus-mail/web typecheck
```

Scenariusze end-to-end: [dokumentacja/testy-e2e.md](../../docs/architecture/nexus-mail/tests-e2e.md).

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Katalogu `.next/` i katalogów `public/icons` i `public/brand` (wynik `sync-brand`) nie zatwierdza się.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
