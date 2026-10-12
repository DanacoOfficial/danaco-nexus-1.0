# @nexus-mail/i18n

Teksty interfejsu Nexus Mail: klucze, odmiana przez liczebnik po polsku, formatowanie dat i liczb, języki `pl` i `en`.
Pakiet jest wspólny dla webmaila, Account Center, panelu administratora, aplikacji mobilnej i desktopowej. Aplikacje natywne
używają go w całości (katalogi i tłumacz). Account Center i panel administratora zostają przy własnych typowanych katalogach kluczy,
ale całą logikę biorą stąd (ADR-0088): język z `Accept-Language`, parametry, liczebniki, rozmiary i czas. Przejście webmaila: zakres W2.

## Zasady

| Zasada       | Zapis                                                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Klucze       | `grupa.nazwa`, po angielsku; wartości po polsku w `src/locales/pl.ts`, które jest źródłem typu `MessageKey`                                         |
| Tłumaczenie  | `src/locales/en.ts` ma typ `Record<MessageKey, Message>`: brak klucza w angielskim jest błędem budowy                                               |
| Liczebniki   | komunikat zależny od liczby to obiekt z formami `one`, `few`, `many`, `other`; pozostałe formy wynikają z reguł języka (`Intl.PluralRules`)         |
| Parametry    | `{nazwa}`; liczby są formatowane dla języka (`1 234`), daty jako data z godziną; `{{` i `}}` to nawiasy dosłowne                                    |
| Błędy        | nieznany klucz, brak `count` w komunikacie z liczebnikiem i brak parametru zgłaszają `MessageError`; tekst nigdy nie jest cicho zastępowany kluczem |
| Strefa czasu | podawana przy tworzeniu tłumacza (`timeZone`), domyślnie strefa urządzenia                                                                          |

## Użycie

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

React (web i React Native): `import { I18nProvider, useI18n } from '@nexus-mail/i18n/react'`. Aplikacja z własnymi kluczami
rozszerza katalogi i używa `createTranslator<MojeKlucze>()` oraz `createI18nBindings<MojeKlucze>()`.

## Polecenia

```bash
pnpm --filter @nexus-mail/i18n build
pnpm --filter @nexus-mail/i18n typecheck
```

Testy (`src/*.test.ts*`) uruchamia `pnpm test` z korzenia monorepo.
