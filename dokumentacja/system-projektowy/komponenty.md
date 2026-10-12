# Katalog komponentów

Import web: `@nexus-mail/design-system/web` (kod) i `@nexus-mail/design-system/web.css` (style). Import React Native: `@nexus-mail/design-system/native-ui`
oraz tokeny `@nexus-mail/design-system/native`. Teksty komponentów są parametrami (`labels`); gotowe zestawy daje `componentLabels` z `@nexus-mail/i18n`.
Komponenty nie zawierają tekstów wpisanych na stałe poza symbolami (×, ✓, ▾), więc każdy język jest obsłużony przez aplikację.

## Zasady wspólne

- Każdy element interaktywny ma widoczny fokus, nazwę dostępną i cel dotyku co najmniej 24 px (web) lub 44 px (React Native).
- Błędy są komunikatem tekstowym powiązanym z polem (`aria-describedby`, `aria-invalid`), nie samym kolorem.
- Komponenty nie pobierają danych ani nie renderują treści wiadomości: treść HTML przychodzi od aplikacji już oczyszczona i odizolowana (ADR-0020).
- Przyciski mają `type="button"`, żeby nie wysyłały formularza przypadkiem.

## Przegląd

| Komponent | Web | React Native | Przeznaczenie |
|---|---|---|---|
| Button, IconButton | `button.tsx` | `button.tsx` | akcje; warianty `primary`, `secondary`, `ghost`, `danger`; stan ładowania zachowuje fokus |
| Input, Textarea | `input.tsx` | `input.tsx` | pola tekstowe z etykietą, podpowiedzią i błędem |
| Select | `select.tsx` | `select.tsx` | wybór z listy; web: element natywny, React Native: arkusz z przyciskami opcji |
| Dialog, Sheet | `dialog.tsx` | `dialog.tsx` | okno modalne i arkusz od krawędzi |
| Toolbar | `toolbar.tsx` | `toolbar.tsx` | grupa narzędzi z jednym przystankiem tabulatora |
| Tabs | `tabs.tsx` | `tabs.tsx` | karty z automatyczną aktywacją; lista pozioma albo pionowa (`orientation`) |
| ConfirmAction | `confirm-action.tsx` | n/d | przycisk operacji nieodwracalnej; potwierdzenie w oknie `Dialog`, przycisk działania nazywa operację |
| AppHeader | `app-header.tsx` | n/d | pasek portalu: znak i tytuł, zalogowana osoba, wybór motywu |
| Motyw przed rysowaniem strony | `theme-boot.ts` (`THEME_BOOT_SCRIPT`) | n/d | skrypt do `<head>` stosujący zapamiętany motyw; bez dyrektywy klienta, więc czyta go układ serwerowy |
| Toast | `toast.tsx` | `toast.tsx` | powiadomienia o zakończonych działaniach, z akcją „Cofnij” |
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

## Klawiatura i ARIA (web)

| Komponent | Klawiatura | ARIA |
|---|---|---|
| Dialog, Sheet | Tab i Shift+Tab krążą w oknie, Escape zamyka, fokus wraca na element otwierający | `role="dialog"`, `aria-modal`, `aria-labelledby`, `aria-describedby`; reszta strony ma `inert`, a przewijanie jest zablokowane |
| Toolbar | strzałki, Home, End przesuwają fokus; jeden przystanek Tab | `role="toolbar"`, `aria-orientation`, `aria-pressed` na przełącznikach |
| Tabs | strzałki zgodne z `orientation` (lewo i prawo albo góra i dół), Home, End zmieniają kartę i fokus; tylko wybrana karta w kolejności Tab | `role="tablist"`, `aria-orientation`, `tab`, `tabpanel`, `aria-selected`, `aria-controls`, `aria-labelledby` |
| ConfirmAction | jak `Dialog`: Escape anuluje, fokus wraca na przycisk wywołujący | przycisk wywołujący z `aria-haspopup="dialog"`, okno nazwane pytaniem; nazwa przycisku wywołującego zawiera cel (`Usuń grupę rodzina@firma.pl`) |
| Toast | najechanie i fokus wstrzymują zamknięcie | `role="status"` dla zwykłych, `role="alert"` dla błędów; obszar ma nazwę |
| ContactPicker | strzałki, Enter, przecinek i średnik zatwierdzają, Backspace usuwa ostatniego odbiorcę, Escape zamyka listę | wzorzec combobox: `aria-expanded`, `aria-controls`, `aria-activedescendant`, `role="listbox"` |
| CalendarGrid | strzałki (dzień, tydzień), Page Up i Page Down (miesiąc), Home i End (początek i koniec tygodnia) | `role="grid"`, `row`, `columnheader`, `gridcell`, `aria-current="date"`, `aria-selected` |
| TaskList | Spacja przełącza pole wyboru | natywne pola wyboru nazwane tytułem zadania |
| AssistantPanel | Enter wysyła, Shift+Enter nowy wiersz | `role="log"` z `aria-live="polite"`, błędy jako `role="alert"` |
| Editor | Ctrl lub Cmd z Enter wysyła | formularz z nazwą, stan zapisu jako `role="status"` |
| Chip | Enter i Spacja | `aria-pressed` dla filtrów, osobny przycisk usuwania z nazwą |

## Stany

Każdy komponent ma stany opisane w Storybooku (`src/web/*.stories.tsx`): domyślny, najechanie, fokus, wyłączony, ładowanie, błąd, pusty tam, gdzie ma to sens.
Widok `AllThemes` pokazuje komponent w czterech motywach obok siebie, a testy wizualne porównują go z obrazem wzorcowym.

## Natywna lista wiadomości: zaznaczanie i akcje

Natywny `MessageList` (`src/native/message-list.tsx`) obsługuje zaznaczanie wielokrotne i akcje na wiadomościach; obie właściwości są opcjonalne, więc lista bez nich działa jak dotąd.

| Właściwość | Znaczenie |
|---|---|
| `selection.selectedIds`, `selection.onToggle(id)`, `selection.onClear()` | zbiór zaznaczonych należy do aplikacji; długie przytrzymanie wiersza przełącza zaznaczenie, a gdy cokolwiek jest zaznaczone, zwykłe dotknięcie przełącza zamiast otwierać |
| `selection.actions`, `selection.onAction(actionId, ids)` | akcje na zaznaczonych (przenieś do archiwum, usuń, oznacz…); pokazuje je pasek nad listą z licznikiem (`aria-live`), każda akcja to zwykły przycisk, więc działa bez gestu |
| `selection.labels` | `count(n)`, `clear`, `select`, `deselect`; teksty podaje aplikacja |
| `rowActions.start`, `rowActions.end`, `rowActions.onAction(actionId, messageId)` | akcje jednej wiadomości pod przeciągnięciem w prawo i w lewo (komponent `SwipeRow`); przeciągnięcie jest tylko skrótem |
| Odpowiedniki bez gestu | każdy wiersz ma akcje dostępności: akcje przeciągnięcia (nazwa = `id` akcji) oraz „zaznacz/odznacz”; wiersz ma też `accessibilityState.selected` |

`MessageAction` ma pola `id`, `label` i opcjonalnie `tone` (`accent` lub `danger`). Podczas zaznaczania wiersze nie reagują na przeciągnięcie, żeby nie kolidowało ono
z przełączaniem. Test: `src/native/native-components.test.tsx` (zaznaczanie długim przytrzymaniem, przełączanie dotknięciem, akcja paska na zaznaczonych, akcje dostępności).

## Logo jako parametr

`Logo` nie zna znaku. Web otrzymuje obiekt `LogoMark` (`logo-mark.json` generowany przez `@nexus-mail/brand`), z jasnym i ciemnym wariantem znaku i logo poziomego;
identyfikatory w SVG są unikalne dla każdego egzemplarza, więc gradient działa także, gdy jeden z wariantów jest ukryty. React Native otrzymuje `NativeLogoMark` z plikami PNG
`expo/logo-*@{1,2,3}x.png`. Zmiana znaku nie wymaga zmian w komponentach.

## Podział: komponenty wspólne, web i natywne

Webmail zachowuje własne układy, a komponenty systemu projektowego przejmują element po elemencie, gdy odpowiednik jest gotowy i pokryty testem;
Account Center i panel administratora są przepięte w całości (przyciski, pola, listy wyboru, nagłówek, karty, potwierdzenia). Stan na 11.10.2026:

| Grupa | Komponenty | Stan |
|---|---|---|
| Wspólne dla web i paneli, przejęte | `ThemeSwitcher`, `DnsRecords` i `DnsRecordsView` (teksty z katalogu aplikacji), `AppHeader`, `Logo`, `ConfirmAction`, skrypt motywu (`theme-boot.ts`), `Tabs` (panel administratora), `Button`, `IconButton`, `Input`, `Textarea`, `Select` (obie aplikacje, każdy formularz i przycisk) | jedna implementacja w `packages/design-system/src/web`; Account Center i panel nie mają własnych przycisków, pól, nagłówka ani widoku rekordów DNS; potwierdzenia operacji nieodwracalnych tylko przez `ConfirmAction` |
| Strona serwerowa zasobów znaku | `@nexus-mail/design-system/brand-server` (`readLogoMark`, `iconLinks`) | jeden moduł dla Account Center i panelu; czyta pliki zapisane przez `pnpm sync-brand` |
| Panele: celowo bez komponentu | `EmptyState`, `Skeleton`, `Toast`, `Toolbar` | puste i ładujące się sekcje to jednowierszowe komunikaty `role="status"` w treści sekcji (`EmptyState` ma własny nagłówek i układ strony, `Skeleton` jest dla list), a komunikat o zapisie i błędzie panelu zostaje na stronie do czasu kolejnej akcji, bo `Toast` znika sam |
| Tylko natywne (React Native) | `native-ui` (`src/native`): arkusze, selektory i układy dotykowe | używane przez `apps/mobile`; `apps/desktop` używa wersji web |
| Webmail: jeszcze nie przepięty | `Dialog`, `Toolbar`, `Toast`, `EmptyState`, `Skeleton`, `Select`, `Button`, `Input` | webmail ma okna i stany własnymi klasami; przepięcie wymaga osobnych testów dla każdego widoku (zakres W2) |
| Web i natywne | `MessageList` (web: lista wirtualizowana z zaznaczaniem i przeciąganiem; natywna: `FlatList`, wiersze z gotowymi tekstami, zaznaczanie wielokrotne i akcje przeciągnięcia z odpowiednikami bez gestu) | osobne implementacje; lista poczty mobile ma przejść na natywną (W2) |
| Web, bez odpowiednika natywnego | `Avatar` | tylko web |

Zasada przy nowej pracy: nowy dialog, menu lub stan modułu w webmailu i panelach powstaje z komponentu systemu, a jeśli go brakuje, komponent dopisuje się
w `packages/design-system/src/web` z historią w Storybooku (nie w aplikacji). Teksty komponentów są parametrami (`labels`), więc katalog tekstów aplikacji
nie wchodzi do systemu; logikę tekstów (język z `Accept-Language`, wstawianie parametrów, liczebniki, rozmiary) dostarcza `@nexus-mail/i18n`, także panelom.
