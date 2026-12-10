<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/architecture/ux.md -->
<!-- Responsibility:   Documents ux.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Doświadczenie użytkownika

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Doświadczenie użytkownika |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | projektant · deweloper · tester |
| **Przeznaczenie** | Opisuje doświadczenie użytkownika w zaimplementowanym stanie: zasady, pierwsze uruchomienie, okno przeglądarki, strony Nexus, konto, pliki i asystenta oraz sposób weryfikacji. |
| **Zakres** | zasady interfejsu, przebieg pierwszego uruchomienia, nowa karta, panel boczny, menu, strony ostrzeżenia i godzin dostępu, profil rodzinny, weryfikacja |
| **Poza zakresem** | wymagania produktu — [Wymagania produktu](prd.md); wygląd — [Wzorzec wizualny stron Nexus One: nowa karta](../../../../design/brand/nexus-one/patterns/pattern-new-card.md); widoki WebUI — [Widoki WebUI](pages-webui.md) |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](../README.md) |
| **Dokumenty powiązane** | [Wymagania produktu](prd.md) · [Widoki WebUI](pages-webui.md) · [Wzorzec wizualny stron Nexus One: nowa karta](../../../../design/brand/nexus-one/patterns/pattern-new-card.md) · [Panel boczny](../../../../apps/nexus-one-browser/docs/sidebar.md) |
| **Źródła normatywne** | `apps/nexus-one-browser/webui/src/pages/` · `apps/nexus-one-browser/browser/ui/` · `apps/nexus-one-browser/patches/040-side-panel.patch` · `apps/nexus-one-browser/docs/sidebar.md` |
| **Zasada nadrzędna** | Tam, gdzie Chromium ma dojrzałą stronę, zostaje ona z motywem i tekstami Nexus; własne strony powstają tylko dla funkcji Nexus. |

---

## Spis treści

1. [Zasady](#1-zasady)
2. [Przebieg pierwszego uruchomienia](#2-przebieg-pierwszego-uruchomienia)
3. [Okno przeglądarki](#3-okno-przeglądarki)
4. [Konto, pliki i asystent poza przeglądarką](#4-konto-pliki-i-asystent-poza-przeglądarką)
5. [Weryfikacja](#5-weryfikacja)

---

## 1. Zasady

- Jeden język wizualny: tokeny W3C systemu projektowego (cztery motywy: `light`, `dark`, `midnight`, `amoled`), komponenty w Lit (wariant React pakietu jest używany poza przeglądarką). Motyw przeglądarki
  powstaje z tych tokenów (mikser kolorów, [Budowa stron WebUI i panel boczny](../../../adr/nexus-one/0026-webui-build-and-side-panel.md)); wariant ciemny wybiera się w „Kolekcjach” albo na stronie ustawień Nexus.
- Tam, gdzie Chromium ma dojrzałą stronę (hasła, historia, zakładki, rozszerzenia, pobrania), zostaje ona z motywem i tekstami Nexus.
- Dostępność: pełna obsługa klawiaturą, role i nazwy ARIA, widoczny fokus, `prefers-reduced-motion`; każda strona jest testowana axe bez naruszeń poważnych i krytycznych.
- Języki: polski i angielski (GRIT w przeglądarce); język strony to język przeglądarki.
- Każdy widok danych ma stany: ładowanie, pusty, błąd (z ponowieniem) i treść.

---

## 2. Przebieg pierwszego uruchomienia

1. `chrome://nexus-welcome`: logowanie kontem Nexus (PKCE) albo pominięcie; „Załóż konto” otwiera rejestrację w Nexus Home (konto z adresem `@nexus.mail.pl` jest kontem, skrzynką e-mail i kontem
   przeglądarki, [Konto przeglądarki to konto Nexus Home](../../../adr/nexus-one/0072-browser-account-is-the-home-account.md)); wybór rodzaju profilu (osobisty, służbowy, rodzinny,
   [Rodzaje profili](../../../adr/nexus-one/0028-profile-kinds-and-family-filter.md)). Zmiana rodzaju jest możliwa tylko z profilu osobistego.
2. Po zalogowaniu działają Sync (zakładki, hasła, klucze dostępu, kolekcje, przestrzenie robocze) oraz panele plików i asystenta bez dodatkowej konfiguracji.

---

## 3. Okno przeglądarki

- Nowa karta `chrome://nexus-newtab` ([Strona nowej karty](../../../adr/nexus-one/0030-new-tab-page.md), [Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](../../../adr/nexus-one/0042-start-page-and-toolbar-design.md)): u góry data oraz stan synchronizacji
  i miejsca w plikach; znak Nexus z pozdrowieniem; pole z trybami „Zapytaj Nexus”, „Szukaj w sieci” i „Szukaj w plikach” (ikony), przełącznikiem incognito i podpowiedziami; rozmowa z Nexusem w polu (zwijana);
  kafelki skrótów (własne, z kafelkiem „Dodaj”, przed najczęściej odwiedzanymi); karty „Dziś w kalendarzu”, „Ostatnie w Cloud” (typ pliku, czas zmiany), „Kolekcje”, „Przestrzenie robocze” z odnośnikami „Otwórz”,
  „Wszystkie” i „Nowa”. `@nexus <pytanie>` w pasku adresu otwiera nową kartę z pytaniem ([„@nexus” w pasku adresu zamiast „@gemini”](../../../adr/nexus-one/0049-nexus-keyword-in-address-bar.md)). Pasek adresu pokazuje `chrome://newtab/` jak w Chromium.
- Panel boczny: Asystent, Cloud, Kolekcje, Notatki, Historia. `Ctrl+Shift+.` pokazuje i chowa panel; `Alt+Shift+1…5` otwiera kolejno Asystenta, Cloud, Kolekcje, Notatki i Historię (Windows i Linux; macOS po budowie na Macu,
  [Dostęp do modułów panelu bocznego z menu i klawiatury](../../../adr/nexus-one/0038-sidebar-module-access.md)); moduły są też w menu panelu bocznego.
  - Asystent: rozmowy Nexusa strumieniowane, historia rozmów, rozmowa incognito, podsumowanie strony i otwartych kart, notatka do Kolekcji. Otwarty PDF i pliki z komputera (PDF, dokumenty biurowe, tekst) idą do rozmowy
    jako pliki przez pliki Nexusa, bo tekst z nich czyta Nexus ([Asystent w przeglądarce](../../../adr/nexus-one/0054-assistant-models-documents-plan.md)). Akcje „Zapamiętaj w Nexusie”, „Zapisz stronę w plikach”, „Dodaj do kalendarza”
    i „Otwórz w Nexusie” opisuje [Przenikanie Nexus One i Nexusa](../integration/crossfade-app.md). Wyboru modelu, kluczy dostawców ani trybu lokalnego nie ma i nie będzie: asystent to zawsze ten sam Nexus z pełnym kontekstem
    i pamięcią osoby prowadzoną dla jej konta, a przeglądarka tylko przekazuje token konta.
  - Cloud: pliki Nexusa (API `/api/cloud`), wysyłanie, „Zapisz w Cloud” dla ostatnich pobrań
    ([Zapis pobranych plików do Nexus Cloud](../../../adr/nexus-one/0032-save-downloads-to-cloud.md)).
  - Kolekcje: kolekcje stron, przestrzenie robocze (zapis kart okna, otwarcie w nowym oknie), motyw ciemny.
- Menu aplikacji: pod „Ustawieniami” wpis „Nexus settings” prowadzi do `chrome://nexus-settings`: konto, rodzaj profilu, plan i kredyty (stan „Bez planu” z przyciskiem zakupu), Sync (stan), asystent, układ okna, motyw
  ciemny (Ciemny, AMOLED, Północ), ochrona, kopia zapasowa profilu (plik szyfrowany hasłem użytkownika, hasło co najmniej 12 znaków, dwukrotnie przy zapisie; przywracanie dopisuje brakujące kolekcje, wpisy
  i przestrzenie robocze, [Kopia profilu: stan i warianty](../../../adr/nexus-one/0055-profile-backup-options.md)), przeglądarka domyślna, język, wersja i aktualizacje, odnośnik do pełnych ustawień.
- Strona ostrzeżenia ochrony `nexus://protection-warning`: „Wróć”, „Przejdź mimo to” (wyjątek dla hosta w danym profilu do zamknięcia profilu) i „Zgłoś błąd”
  ([Wzorzec wizualny stron WebUI, motywy na stronach i strona ostrzeżenia ochrony](../../../adr/nexus-one/0053-webui-visual-pattern.md)).
- Strona godzin dostępu `nexus://access-blocked`: pokazuje się zamiast adresu, gdy profil dziecka jest poza godzinami dostępu ustawionymi przez rodzica; podaje dzień i godzinę najbliższego otwarcia
  ([Kontrola czasu u dziecka](../../../adr/nexus-one/0060-child-screen-time-control.md)).
- Profil rodzinny: strona z listy filtra rodzica kończy się błędem `ERR_BLOCKED_BY_ADMINISTRATOR` (strona błędu Chromium).
- Wygląd stron: [Wzorzec wizualny stron Nexus One: nowa karta](../../../../design/brand/nexus-one/patterns/pattern-new-card.md), zrzuty w `screenshots/`.

---

## 4. Konto, pliki i asystent poza przeglądarką

Portali konta, plików i asystenta nie ma: konto prowadzi Nexus Home ([Konta wyłącznie w Nexus Home](../../../adr/nexus-one/0051-accounts-only-in-nexus-home.md)), a pliki i rozmowy aplikacja Nexus
([Nexus One jako część pakietu połączonych aplikacji Nexus](../../../adr/nexus-one/0043-connected-nexus-suite.md)). Strona produktu z pobieraniem to `danaco-nexus.pl/nexus-one` (repozytorium Nexus Home, `strona/nexus-one.html`).

---

## 5. Weryfikacja

- WebUI przeglądarki: testy Lit z axe (`pnpm -C apps/nexus-one-browser/webui test`) i `browser_tests Nexus*`.
- Wygląd stron WebUI wymaga zrzutów zbudowanych zasobów ([Stan weryfikacji](../validation/gates.md)).
- Pomiar wydajności widoków: [Wydajność](../../../../apps/nexus-one-browser/docs/performance.md).

---

*Koniec dokumentu. Doświadczenie użytkownika — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
