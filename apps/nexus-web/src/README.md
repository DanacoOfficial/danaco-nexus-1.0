<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-web/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kod warstwy klienckiej

## Cel

Kod aplikacji Nexusa i strony produktu: powłoka, moduły, portal, płatności, strona produktu.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `tools/nexus/release-checks`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__tests__/` | testy jednostkowe Vitest | zespół (git) | tak |
| `components/` | wspólne komponenty interfejsu | zespół (git) | tak |
| `data/` | dane stron: SEO, zastosowania, odmiana | zespół (git) | tak |
| `landing/` | strona produktu (sekcje, cennik) | zespół (git) | tak |
| `funnel/` | zapamiętanie źródła wejścia (lejek) | zespół (git) | tak |
| `media/` | katalog filmów i animacji | zespół (git) | tak |
| `modules/` | moduły aplikacji | zespół (git) | tak |
| `payments/` | kredyty, plany i paski dostępu | zespół (git) | tak |
| `portal/` | portal produktu: strony treści | zespół (git) | tak |
| `prerender/` | elementy używane tylko przy prerenderze | zespół (git) | tak |
| `motion/` | przejścia i animacje widoków | zespół (git) | tak |
| `shell/` | powłoka aplikacji: nawigacja, ekrany startu i wylogowania | zespół (git) | tak |
| `terminal/` | terminal w przeglądarce | zespół (git) | tak |
| `ui/` | Biblioteka komponentów — `frontend/src/ui` | zespół (git) | tak |
| `voice/` | tryb głosowy i dyktowanie | zespół (git) | tak |
| `website/` | elementy wspólne stron publicznych | zespół (git) | tak |
| `address-public.test.ts` | test wyznaczania adresu publicznego | zespół (git) | tak |
| `address-public.ts` | Adres publiczny, z którego budujemy adresy kanoniczne i og:url | zespół (git) | tak |
| `api.ts` | Klient API Danaco Nexus: zapytania JSON, przesyłanie plików z postępem, strumień zdarzeń | zespół (git) | tak |
| `App.tsx` | Aplikacja: trasy (strona startowa, logowanie, powłoka z modułami, panel osadzony) i stan logowania | zespół (git) | tak |
| `errors.ts` | Komunikaty błędów dla klienta: po polsku, bez treści wyjątków i bez nazw narzędzi | zespół (git) | tak |
| `entry-server.tsx` | Wejście serwerowe prerenderu: rysuje stronę produktu (`/`, `/start`) i portal (`/portal/…`) | zespół (git) | tak |
| `account-home.test.tsx` | Logowanie kontem Nexus Home: adresy tras zaplecza, ekran logowania i komunikaty nieudanego logowania | zespół (git) | tak |
| `account-home.ts` | Konto Nexus Home przez trasy zaplecza `/api/auth/home/…`: logowanie, zakładanie konta i panel konta | zespół (git) | tak |
| `main.tsx` | punkt wejścia aplikacji | zespół (git) | tak |
| `nowosci.ts` | Znacznik „są nowe zmiany”: czy od ostatniego zajrzenia wyszło nowe wydanie | zespół (git) | tak |
| `preferences.ts` | Preferencje konta: ustawienia, które jadą za użytkownikiem, a nie za przeglądarką | zespół (git) | tak |
| `pwa-routes.ts` | Adresy, które service worker oddaje sieci zamiast powłoki aplikacji (`navigateFallbackDenylist`) | zespół (git) | tak |
| `pwa.ts` | Aplikacja instalowana (PWA): rejestracja service workera, aktualizacje i instalacja | zespół (git) | tak |
| `run-state.ts` | Nakładanie zdarzeń strumienia zadania na turę asystenta (funkcja czysta, testowalna) | zespół (git) | tak |
| `seo.test.ts` | test metadanych SEO | zespół (git) | tak |
| `seo.ts` | Widoczność w wyszukiwarkach dla ekranów poza portalem: strona produktu | zespół (git) | tak |
| `share.ts` | Odbiór plików udostępnionych do Nexusa z innych aplikacji (patrz public/share-target.js) | zespół (git) | tak |
| `trace-login.ts` | ślad wcześniejszego logowania na stronie produktu | zespół (git) | tak |
| `styles.css` | arkusz aplikacji (Tailwind CSS 4) | zespół (git) | tak |
| `theme.ts` | Motyw interfejsu: ciemny (domyślny), jasny albo zgodny z systemem | zespół (git) | tak |
| `typography.test.tsx` | test twardych spacji w treściach | zespół (git) | tak |
| `typography.ts` | Twarde spacje w tekstach strony produktu i portalu — te same reguły co w wiadomościach | zespół (git) | tak |
| `vite-env.d.ts` | typy środowiska Vite (`vite/client`) | zespół (git) | tak |
| `nexus-one.ts`, `nexus-one.test.ts` | integracja z przeglądarką Nexus One w interfejsie i jej test | zespół (git) | tak |
| `no-vnc.d.ts` | typy używanej części klienta noVNC | zespół (git) | tak |
| `full-history.ts` | moduły bez przycisku „starsze wiadomości” czytają całą historię | zespół (git) | tak |
| `events-sse.ts` | typy zdarzeń SSE generowane z `narzedzia/zdarzenia-sse` (nie edytować ręcznie) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
