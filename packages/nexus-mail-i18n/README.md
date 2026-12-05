<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-i18n/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Pakiet i18n (`@nexus-mail/i18n`)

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
| **Tytuł** | Pakiet i18n (`@nexus-mail/i18n`) |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper aplikacji korzystających z tekstów interfejsu, deweloper komponentów design-system |
| **Przeznaczenie** | Opisuje zasady, użycie i polecenia pakietu tekstów, aby deweloper dodawał teksty, liczebniki i formatowanie zgodnie z jedną logiką. |
| **Zakres** | klucze i języki `pl` oraz `en`, odmiana przez liczebnik, formatowanie dat i liczb, użycie w aplikacjach z własnymi kluczami i w React, polecenia, wykaz, sprzątanie |
| **Poza zakresem** | katalogi kluczy Account Center i panelu administratora (`src/` każdej aplikacji), etykiety komponentów poza `componentLabels` ([Katalog komponentów](../../docs/architecture/nexus-mail/design-system/components.md)) |
| **Dokument nadrzędny** | Pakiety klienckie |
| **Dokumenty powiązane** | [Pakiet design-system](../nexus-mail-design-system/README.md) · [Account Center](../../apps/nexus-mail-account-center/README.md) · [Panel administratora](../../apps/nexus-mail-admin/README.md) · [Wzorce](../../docs/architecture/nexus-mail/design-system/patterns.md) |
| **Źródła normatywne** | `aplikacja/packages/nexus-mail-i18n/src/` · [Wspólna logika tekstów paneli](../../docs/adr/nexus-mail/0088-common-logic-texts-panels.md) |
| **Zasada nadrzędna** | Gdy opis w tym dokumencie i kod pakietu różnią się, rozstrzyga kod pakietu. |

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Zasady](#3-zasady)
4. [Użycie](#4-użycie)
5. [Polecenia](#5-polecenia)
6. [Wykaz](#6-wykaz)
7. [Sprzątanie](#7-sprzątanie)
8. [Kryteria odbioru](#8-kryteria-odbioru)

---

## 1. Cel

Teksty interfejsu Nexus Mail: klucze, odmiana przez liczebnik po polsku, formatowanie dat i liczb,
języki `pl` i `en`. Pakiet jest wspólny dla webmaila, Account Center, panelu administratora,
aplikacji mobilnej i desktopowej.

Aplikacje natywne używają go w całości (katalogi i tłumacz). Account Center i panel administratora
zostają przy własnych typowanych katalogach kluczy, ale całą logikę biorą stąd
([decyzja: wspólna logika tekstów paneli](../../docs/adr/nexus-mail/0088-common-logic-texts-panels.md)):
język z `Accept-Language`, parametry, liczebniki, rozmiary i czas. Przejście webmaila na tę logikę
należy do pracy nad webmailem.

---

## 2. Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail; pakiet jest zależnością
wszystkich aplikacji klienckich.

---

## 3. Zasady

| Zasada | Zapis |
|---|---|
| Klucze | `grupa.nazwa`, po angielsku; wartości po polsku w `src/locales/pl.ts`, które jest źródłem typu `MessageKey` |
| Tłumaczenie | `src/locales/en.ts` ma typ `Record<MessageKey, Message>`: brak klucza w angielskim jest błędem budowy |
| Liczebniki | komunikat zależny od liczby to obiekt z formami `one`, `few`, `many`, `other`; pozostałe formy wynikają z reguł języka (`Intl.PluralRules`) |
| Parametry | `{nazwa}`; liczby są formatowane dla języka (`1 234`), daty jako data z godziną; `{{` i `}}` to nawiasy dosłowne |
| Błędy | nieznany klucz, brak `count` w komunikacie z liczebnikiem i brak parametru zgłaszają `MessageError`; tekst nigdy nie jest cicho zastępowany kluczem |
| Strefa czasu | podawana przy tworzeniu tłumacza (`timeZone`), domyślnie strefa urządzenia |

---

## 4. Użycie

Aplikacja z katalogami pakietu:

```ts
import { createDefaultTranslator, resolveLocale, componentLabels } from '@nexus-mail/i18n';

const translator = createDefaultTranslator(resolveLocale(navigator.languages), 'Europe/Warsaw');
translator.t('mail.unreadCount', { count: 3 }); // 3 nieprzeczytane wiadomości
translator.formatDate(message.receivedAt, 'dateTime');
translator.formatRelativeTime(message.receivedAt); // 5 minut temu
const labels = componentLabels(translator); // gotowe etykiety komponentów design systemu
```

Aplikacja z własnymi kluczami (panele web):

```ts
import { countText, formatDuration, formatSize, formatText, localeFromAcceptLanguage } from '@nexus-mail/i18n';

localeFromAcceptLanguage(request.headers.get('accept-language')); // 'pl' albo 'en', kolejność wg q
formatText('pl', 'Pokazano {n} z {total}', { n: 3, total: 1234 });
countText('pl', { one: '{count} dzień', few: '{count} dni', many: '{count} dni', other: '{count} dnia' }, 5); // 5 dni
formatSize('pl', 1.5 * 1024 ** 3); // 1,5 GB
formatDuration('pl', 300); // 5 min
```

React (web i React Native): `import { I18nProvider, useI18n } from '@nexus-mail/i18n/react'`.
Aplikacja z własnymi kluczami rozszerza katalogi i używa `createTranslator<MojeKlucze>()` oraz
`createI18nBindings<MojeKlucze>()`.

---

## 5. Polecenia

```bash
pnpm --filter @nexus-mail/i18n build
pnpm --filter @nexus-mail/i18n typecheck
```

Testy (`src/*.test.ts*`) uruchamia `pnpm test` z korzenia monorepo.

---

## 6. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | kod pakietu: tłumacz, katalogi `src/locales/pl.ts` i `src/locales/en.ts`, formatowanie, powiązania React, testy | zespół (git) | tak |
| `package.json`, `tsconfig.json`, `tsconfig.build.json` | konfiguracja pakietu | zespół (git) | tak |
| `dist/` | wyjście `build` | `pnpm build` | nie (poza git) |

---

## 7. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym
wykazie. `dist/` jest generowany i nie wchodzi do repozytorium. Plików roboczych, kopii i wyników
uruchomień tu się nie zostawia.

---

## 8. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każdy klucz z `pl.ts` ma tłumaczenie w `en.ts` | `pnpm --filter @nexus-mail/i18n typecheck` (typ `Record<MessageKey, Message>`) |
| Odmiana przez liczebnik i formatowanie działają | `pnpm test` w korzeniu `aplikacja` (pliki `src/*.test.ts*`) |
| Pakiet się buduje | `pnpm --filter @nexus-mail/i18n build` |

---

*Koniec dokumentu. Pakiet i18n — Stan wdrożenia, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
