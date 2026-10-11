# @nexus-mail/i18n

Teksty interfejsu Nexus Mail: klucze, odmiana przez liczebnik po polsku, formatowanie dat i liczb, języki `pl` i `en`.
Pakiet jest wspólny dla webmaila, Account Center, panelu administratora, aplikacji mobilnej i desktopowej. Przenoszenie tekstów
istniejących aplikacji do pakietu należy do zespołów tych aplikacji (MK-017, MK-054, MK-110).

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

React (web i React Native): `import { I18nProvider, useI18n } from '@nexus-mail/i18n/react'`. Aplikacja z własnymi kluczami
rozszerza katalogi i używa `createTranslator<MojeKlucze>()` oraz `createI18nBindings<MojeKlucze>()`.

## Polecenia

```bash
pnpm --filter @nexus-mail/i18n build
pnpm --filter @nexus-mail/i18n typecheck
```

Testy (`src/*.test.ts*`) uruchamia `pnpm test` z korzenia monorepo.
