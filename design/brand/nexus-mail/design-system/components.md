<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-mail/design-system/components.md -->
<!-- Responsibility:   Documents components.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Katalog komponentów

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta elektroniczna w ekosystemie Danaco Nexus |
| **Opis** | Nexus Mail jest systemem poczty elektronicznej z kalendarzem, kontaktami i notatkami, obsługiwanym przez klienta web, aplikację desktopową i mobilną oraz panele konta i administratora, zintegrowanym z kontem Nexus Home i asystentem Nexus. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | v0.1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Katalog komponentów |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper aplikacji web i React Native, deweloper paneli Account Center i administratora, projektant interfejsu |
| **Przeznaczenie** | Wymienia komponenty web i React Native, ich przeznaczenie, obsługę klawiatury, ARIA i stany, a deweloper na tej podstawie używa komponentu systemu zamiast własnego. |
| **Zakres** | import komponentów, zasady wspólne, przegląd komponentów, klawiatura i ARIA, stany, natywna lista wiadomości, `Logo`, podział komponentów między web, panele i natywne |
| **Poza zakresem** | wartości tokenów ([Kolor, typografia i układ](color-typography-layout.md)), składanie komponentów w ekrany ([Wzorce](patterns.md)), pomiary dostępności ([Dostępność](accessibility.md)) |
| **Dokument nadrzędny** | [Księga systemu projektowego](README.md) |
| **Dokumenty powiązane** | [Wzorce](patterns.md) · [Dostępność](accessibility.md) · [Kolor, typografia i układ](color-typography-layout.md) · [Ikonografia](iconography.md) · [Pakiet design-system](../../../../packages/nexus-mail-design-system/README.md) |
| **Źródła normatywne** | `packages/nexus-mail-design-system/src/web/` · `packages/nexus-mail-design-system/src/native/` · `packages/nexus-mail-i18n/` |
| **Zasada nadrzędna** | Gdy opis w tym dokumencie i kod komponentu różnią się, rozstrzyga kod komponentu. |

## Spis treści

1. [Import i zasady wspólne](#1-import-i-zasady-wspólne)
2. [Przegląd](#2-przegląd)
3. [Klawiatura i ARIA (web)](#3-klawiatura-i-aria-web)
4. [Stany](#4-stany)
5. [Natywna lista wiadomości: zaznaczanie i akcje](#5-natywna-lista-wiadomości-zaznaczanie-i-akcje)
6. [Logo jako parametr](#6-logo-jako-parametr)
7. [Podział: komponenty wspólne, web i natywne](#7-podział-komponenty-wspólne-web-i-natywne)
8. [Kryteria odbioru](#8-kryteria-odbioru)

---

## 1. Import i zasady wspólne

Import web: `@nexus-mail/design-system/web` (kod) i `@nexus-mail/design-system/web.css` (style).
Import React Native: `@nexus-mail/design-system/native-ui` oraz tokeny
`@nexus-mail/design-system/native`. Teksty komponentów są parametrami (`labels`); gotowe zestawy
daje `componentLabels` z `@nexus-mail/i18n`. Komponenty nie zawierają tekstów wpisanych na stałe
poza symbolami (×, ✓, ▾), więc każdy język jest obsłużony przez aplikację.

Zasady wspólne:

- Każdy element interaktywny ma widoczny fokus, nazwę dostępną i cel dotyku co najmniej 24 px (web)
  lub 44 px (React Native).
- Błędy są komunikatem tekstowym powiązanym z polem (`aria-describedby`, `aria-invalid`), nie samym
  kolorem.
- Komponenty nie pobierają danych ani nie renderują treści wiadomości: treść HTML przychodzi od
  aplikacji już oczyszczona i odizolowana
  ([decyzja: renderowanie treści HTML wiadomości](../../../../docs/adr/nexus-mail/0020-rendering-html.md)).
- Przyciski mają `type="button"`, żeby nie wysyłały formularza przypadkiem.
- Komponent z hookami stanu, efektów albo kontekstu (`useState`, `useEffect`, `createContext`) zaczyna się dyrektywą `'use client'`; dzięki temu kod serwerowy aplikacji Next.js może importować zbiorczy punkt wejścia (`@nexus-mail/design-system/web`) bez błędu budowy.

---

## 2. Przegląd

| Komponent | Web | React Native | Przeznaczenie |
|---|---|---|---|
| Button, IconButton | `button.tsx` | `button.tsx` | akcje; warianty `primary`, `secondary`, `ghost`, `danger`; stan ładowania zachowuje fokus |
| LinkButton | `button.tsx` | n/d | odnośnik w kształcie przycisku: przejście na inną stronę, tam gdzie przycisk działałby na tej samej |
| Input, Textarea | `input.tsx` | `input.tsx` | pola tekstowe z etykietą, podpowiedzią i błędem |
| Select | `select.tsx` | `select.tsx` | wybór z listy; web: element natywny, React Native: arkusz z przyciskami opcji |
| Dialog, Sheet | `dialog.tsx` | `dialog.tsx` | okno nakładkowe i arkusz od krawędzi |
| Toolbar | `toolbar.tsx` | `toolbar.tsx` | grupa narzędzi z jednym przystankiem tabulatora |
| Tabs | `tabs.tsx` | `tabs.tsx` | karty z automatyczną aktywacją; lista pozioma albo pionowa (`orientation`) |
| ConfirmAction | `confirm-action.tsx` | n/d | przycisk operacji nieodwracalnej; potwierdzenie w oknie `Dialog`, przycisk działania nazywa operację |
| AppHeader | `app-header.tsx` | n/d | pasek portalu: znak i tytuł, zalogowana osoba, wybór motywu |
| Card | `card.tsx` | n/d | ramka grupująca pola i tekst jednego zadania; element `section`, `li`, `div` albo `article`, ton `surface` albo `subtle` |
| DataTable | `data-table.tsx` | n/d | tabela rekordów: nagłówki powiązane z komórkami (`scope="col"`), nazwa tabeli jako opis dla czytnika, przewijanie w poziomie na wąskim ekranie, kolumna działań z ukrytym nagłówkiem |
| SignInFailure | `sign-in-failure.tsx` | n/d | strona nieudanego logowania: znak, nagłówek, komunikat dla człowieka, ponowienie, odnośnik do rejestracji |
| SkipLink | `skip-link.tsx` | n/d | pierwszy przystanek Tab, widoczny po fokusie: przejście do treści z pominięciem nawigacji |
| Motyw przed rysowaniem strony | `theme-boot.ts` (`THEME_BOOT_SCRIPT`) | n/d | skrypt do `<head>` stosujący zapamiętany motyw; bez dyrektywy klienta, więc czyta go układ serwerowy |
| Toast | `toast.tsx` | `toast.tsx` | dymek powiadomienia o zakończonych działaniach, z akcją „Cofnij” |
| Badge, CountBadge | `badge.tsx` | `badge.tsx` | status i liczniki |
| Chip | `chip.tsx` | `chip.tsx` | filtry, etykiety, odbiorcy |
| Reader | `reader.tsx` | `reader.tsx` | układ okna czytania wiadomości |
| Editor, EditorRow | `editor.tsx` | `editor.tsx` | układ okna pisania; silnik edycji zostaje w aplikacji |
| CalendarGrid | `calendar-grid.tsx`, `calendar-dates.ts` | `calendar-grid.tsx` | siatka miesiąca i tygodnia |
| TaskList | `task-list.tsx` | `task-list.tsx` | lista zadań z polami wyboru |
| ContactPicker | `contact-picker.tsx` | `contact-picker.tsx` | pole odbiorców z podpowiedziami |
| AssistantPanel | `assistant-panel.tsx` | `assistant-panel.tsx` | panel asystenta Nexusa: rozmowa, propozycje, pole wiadomości |
| EmptyState | `empty-state.tsx` | `empty-state.tsx` | stan pusty z następnym krokiem |
| Skeleton, SkeletonList | `skeleton.tsx` | `skeleton.tsx` | stan ładowania |
| Logo | `logo.tsx` | `logo.tsx` | znak jako parametr: SVG z `logo-mark.json` (web), PNG według motywu (React Native) |
| MessageList, Avatar | `message-list.tsx`, `avatar.tsx` | n/d | lista wirtualizowana i awatar (istniejące) |

Kolumna „React Native” zawiera n/d, gdy komponent nie ma wersji natywnej.

---

## 3. Klawiatura i ARIA (web)

| Komponent | Klawiatura | ARIA |
|---|---|---|
| Dialog, Sheet | Tab i Shift+Tab krążą w oknie, Escape zamyka, fokus wraca na element otwierający | `role="dialog"`, `aria-modal`, `aria-labelledby`, `aria-describedby`; reszta strony ma `inert`, a przewijanie jest zablokowane |
| Toolbar | strzałki, Home, End przesuwają fokus; jeden przystanek Tab | `role="toolbar"`, `aria-orientation`, `aria-pressed` na przełącznikach |
| Tabs | strzałki zgodne z `orientation` (lewo i prawo albo góra i dół), Home, End zmieniają kartę i fokus; tylko wybrana karta w kolejności Tab | `role="tablist"`, `aria-orientation`, `tab`, `tabpanel`, `aria-selected`, `aria-controls`, `aria-labelledby` |
| ConfirmAction | jak `Dialog`: Escape anuluje, fokus wraca na przycisk wywołujący | przycisk wywołujący z `aria-haspopup="dialog"`, okno nazwane pytaniem; nazwa przycisku wywołującego zawiera cel (`Usuń grupę rodzina@firma.pl`) |
| Toast | wskazanie kursorem i fokus wstrzymują zamknięcie | `role="status"` dla zwykłych, `role="alert"` dla błędów; obszar ma nazwę |
| ContactPicker | strzałki, Enter, przecinek i średnik zatwierdzają, Backspace usuwa ostatniego odbiorcę, Escape zamyka listę | wzorzec combobox: `aria-expanded`, `aria-controls`, `aria-activedescendant`, `role="listbox"` |
| CalendarGrid | strzałki (dzień, tydzień), Page Up i Page Down (miesiąc), Home i End (początek i koniec tygodnia) | `role="grid"`, `row`, `columnheader`, `gridcell`, `aria-current="date"`, `aria-selected` |
| TaskList | Spacja przełącza pole wyboru | natywne pola wyboru nazwane tytułem zadania |
| AssistantPanel | Enter wysyła, Shift+Enter nowy wiersz | `role="log"` z `aria-live="polite"`, błędy jako `role="alert"` |
| Editor | Ctrl lub Cmd z Enter wysyła | formularz z nazwą, stan zapisu jako `role="status"` |
| Chip | Enter i Spacja | `aria-pressed` dla filtrów, osobny przycisk usuwania z nazwą |

---

## 4. Stany

Każdy komponent ma stany opisane w Storybooku (`src/web/*.stories.tsx`): domyślny, wskazanie
kursorem, fokus, wyłączony, ładowanie, błąd, pusty (komponenty z listą lub zawartością zależną od
danych). Widok `AllThemes` pokazuje komponent w czterech motywach obok siebie, a testy wizualne
porównują go z obrazem wzorcowym.

---

## 5. Natywna lista wiadomości: zaznaczanie i akcje

Natywny `MessageList` (`src/native/message-list.tsx`) obsługuje zaznaczanie wielokrotne i akcje na
wiadomościach; obie właściwości mogą zostać pominięte, a lista bez nich działa jak dotychczas.

| Właściwość | Znaczenie |
|---|---|
| `selection.selectedIds`, `selection.onToggle(id)`, `selection.onClear()` | zbiór zaznaczonych należy do aplikacji; długie przytrzymanie wiersza przełącza zaznaczenie, a gdy cokolwiek jest zaznaczone, zwykłe dotknięcie przełącza zamiast otwierać |
| `selection.actions`, `selection.onAction(actionId, ids)` | akcje na zaznaczonych podane przez aplikację; pokazuje je pasek nad listą z licznikiem (`aria-live`), każda akcja to zwykły przycisk, więc działa bez gestu |
| `selection.labels` | `count(n)`, `clear`, `select`, `deselect`; teksty podaje aplikacja |
| `rowActions.start`, `rowActions.end`, `rowActions.onAction(actionId, messageId)` | akcje jednej wiadomości pod przeciągnięciem w prawo i w lewo (komponent `SwipeRow`); przeciągnięcie jest tylko skrótem |
| Akcje bez gestu | każdy wiersz ma akcje dostępności: akcje przeciągnięcia (nazwa = `id` akcji) oraz „zaznacz/odznacz”; wiersz ma też `accessibilityState.selected` |

`MessageAction` ma pola `id`, `label` i `tone` (`accent` lub `danger`; brak pola oznacza `accent`).
Podczas zaznaczania wiersze nie reagują na przeciągnięcie, żeby nie kolidowało ono z przełączaniem.
Test: `src/native/native-components.test.tsx` (zaznaczanie długim przytrzymaniem, przełączanie
dotknięciem, akcja paska na zaznaczonych, akcje dostępności).

---

## 6. Logo jako parametr

`Logo` nie zna znaku. Web otrzymuje obiekt `LogoMark` (`logo-mark.json` generowany przez
`@nexus-mail/brand`), z jasnym i ciemnym wariantem znaku i logo poziomego. Identyfikatory w SVG są
unikalne dla każdego egzemplarza, więc gradient działa także, gdy jeden z wariantów jest ukryty.
React Native otrzymuje `NativeLogoMark` z plikami PNG `expo/logo-*@{1,2,3}x.png`. Zmiana znaku nie
wymaga zmian w komponentach.

---

## 7. Podział: komponenty wspólne, web i natywne

Webmail zachowuje własne układy, a komponenty systemu projektowego przejmują element po elemencie,
gdy komponent systemu istnieje i jest pokryty testem. Account Center i panel administratora są
przepięte w całości (przyciski, odnośniki-przyciski, pola, listy wyboru, nagłówek, karty, tabele,
potwierdzenia, ekran błędu logowania, odnośnik pomijający nawigację). Stan na 2026-10-12:

| Grupa | Komponenty | Oznaczenie | Uwagi |
|---|---|---|---|
| Wspólne dla web i paneli, przejęte | `ThemeSwitcher`, `DnsRecords` i `DnsRecordsView` (teksty z katalogu aplikacji), `AppHeader`, `Logo`, `ConfirmAction`, skrypt motywu (`theme-boot.ts`), `Tabs` (panel administratora), `Card`, `DataTable`, `LinkButton`, `SignInFailure`, `SkipLink`, `Button`, `IconButton`, `Input`, `Textarea`, `Select` (obie aplikacje, każdy formularz i przycisk) | [DZIAŁA] | jedna implementacja w `packages/design-system/src/web`; Account Center i panel nie mają własnych przycisków, pól, kart, tabel, nagłówka, ekranu błędu logowania ani widoku rekordów DNS; potwierdzenia operacji nieodwracalnych tylko przez `ConfirmAction` |
| Strona serwerowa zasobów znaku | `@nexus-mail/design-system/brand-server` (`readLogoMark`, `iconLinks`) | [DZIAŁA] | jeden moduł dla Account Center i panelu; czyta pliki zapisane przez `pnpm sync-brand` |
| Panele: celowo bez komponentu | `EmptyState`, `Skeleton`, `Toast`, `Toolbar` | [DZIAŁA] | puste i ładujące się sekcje to jednowierszowe komunikaty `role="status"` w treści sekcji (`EmptyState` ma własny nagłówek i układ strony, `Skeleton` jest dla list), a komunikat o zapisie i błędzie panelu zostaje na stronie do czasu kolejnej akcji, bo `Toast` znika sam |
| Tylko natywne (React Native) | `native-ui` (`src/native`): arkusze, selektory i układy dotykowe | [DZIAŁA] | używane przez `apps/mobile`; `apps/desktop` używa wersji web |
| Webmail: jeszcze nie przepięty | `Dialog`, `Toolbar`, `Toast`, `EmptyState`, `Skeleton`, `Select`, `Button`, `Input` | [NIEZINTEGROWANE] | webmail ma okna i stany własnymi klasami; przepięcie wymaga osobnych testów dla każdego widoku i należy do pracy nad webmailem |
| Web i natywne | `MessageList` (web: lista wirtualizowana z zaznaczaniem i przeciąganiem; natywna: `FlatList`, wiersze z gotowymi tekstami, zaznaczanie wielokrotne i akcje przeciągnięcia z akcjami bez gestu) | [DZIAŁA CZĘŚCIOWO] | osobne implementacje; lista poczty mobile ma przejść na natywną w pracy nad aplikacją mobilną |
| Web, bez wersji natywnej | `Avatar` | [DZIAŁA] | tylko web |

Zasada przy nowej pracy: nowy dialog, menu lub stan modułu w webmailu i panelach powstaje
z komponentu systemu, a jeśli go brakuje, komponent dopisuje się w `packages/design-system/src/web`
z historią w Storybooku, nie w aplikacji. Teksty komponentów są parametrami (`labels`), więc katalog
tekstów aplikacji nie wchodzi do systemu; logikę tekstów (język z `Accept-Language`, wstawianie
parametrów, liczebniki, rozmiary) dostarcza `@nexus-mail/i18n`, także panelom.

---

## 8. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każdy komponent z rozdziału „Przegląd” ma plik wskazany w kolumnie „Web” lub „React Native” | porównanie tabeli z `packages/nexus-mail-design-system/src/web` i `src/native` |
| Każdy komponent web ma historię w Storybooku | `pnpm --filter @nexus-mail/design-system build-storybook` |
| Zaznaczanie i akcje natywnej listy działają | `pnpm test` w korzeniu `aplikacja` (plik `native-components.test.tsx`) |
| Account Center i panel administratora nie mają własnych przycisków, pól, kart, tabel ani nagłówka | przegląd `apps/nexus-mail-account-center/src` i `apps/nexus-mail-admin/src`: brak elementów `button`, `input`, `select`, `table` i klas ramek wpisanych wprost |

---

*Koniec dokumentu. Katalog komponentów — Stan wdrożenia, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
