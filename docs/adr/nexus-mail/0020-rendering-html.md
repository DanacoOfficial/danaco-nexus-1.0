<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0020-rendering-html.md -->
<!-- Responsibility:   Documents 0020-rendering-html.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0020. Renderowanie treści HTML wiadomości

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-30 |
| **Dotyczy** | `aplikacja/packages/domain` (`sanitizeEmailHtml`), `apps/web`, `apps/desktop`, `apps/mobile` |

## Kontekst

Treść HTML wiadomości pochodzi od dowolnego nadawcy. Musi się wyświetlić wiernie (układ tabel,
style liniowe, obrazy osadzone `cid:`), ale nie może: wykonać skryptu, przejąć sesji webmaila,
wysłać formularza, podszyć się pod interfejs (CSS nakładający elementy), ani zdradzić nadawcy, że
wiadomość została otwarta (piksele śledzące, zdalne obrazy, czcionki, tła w CSS).

## Rozważone warianty

| Kryterium | Sam DOMPurify w drzewie strony | Iframe `sandbox` bez sanitizacji | DOMPurify + iframe `sandbox` + CSP w `srcdoc` |
|---|---|---|---|
| Wykonanie skryptu | zależy od kompletności listy | zablokowane przez sandbox | zablokowane dwukrotnie |
| Wpływ CSS na interfejs | możliwy (style globalne) | brak (osobny dokument) | brak |
| Formularze, `<base>`, meta refresh | usuwane przez listę | częściowo | usuwane i blokowane |
| Zdalne zasoby (śledzenie) | tylko w atrybutach | nie | usuwane + CSP `img-src` bez zdalnych adresów |
| Wierność | dobra | pełna | dobra |

## Decyzja

Warstwy obrony w kolejności:

1. **Sanitizacja** `sanitizeEmailHtml` (DOMPurify, profil HTML): usunięte `script`, `style` z `@import`,
   `form`, `input`, `button`, `select`, `textarea`, `iframe`, `frame`, `object`, `embed`, `applet`,
   `link`, `meta`, `base`, `svg`, `math`, `template`; atrybuty zdarzeń i `srcset`; adresy tylko
   `http(s):`, `mailto:`, `tel:`, `cid:`, `data:image/*`.
2. **Zdalne treści zablokowane domyślnie**: `src` obrazów, `background`, `poster` oraz `url(...)` w stylach
   zamieniane na `data-nexus-blocked`; po zgodzie użytkownika (per wiadomość lub per nadawca) adresy
   trafiają do **proxy obrazów** BFF (`/api/image-proxy`), które pobiera obraz po stronie serwera
   bez ciasteczek i nagłówka Referer, przyjmuje tylko `image/*` do 10 MB, odrzuca adresy prywatne
   (SSRF) i obrazy 1×1 (piksele śledzące usuwane zawsze, także przed zgodą).
3. **Linki**: `target="_blank" rel="noopener noreferrer"`; przed otwarciem interfejs pokazuje
   docelowy adres, gdy tekst linku wygląda jak inny adres (ochrona przed phishingiem).
4. **Izolacja**: treść w `<iframe sandbox="allow-popups allow-popups-to-escape-sandbox">` (bez
   `allow-scripts`, bez `allow-same-origin`, bez `allow-forms`) z `srcdoc`, w którym nagłówek
   `<meta http-equiv="Content-Security-Policy">` ustawia `default-src 'none'; img-src data: blob:
   <proxy>; style-src 'unsafe-inline'; font-src data:`.
5. **CSP aplikacji** (nonce, `frame-ancestors 'none'`, `connect-src 'self'`) chroni sam webmail.

Desktop (Tauri) używa tych samych komponentów web; mobile renderuje w `react-native-webview` z
wyłączonym JavaScriptem i tym samym `srcdoc`.

## Konsekwencje

- Wiadomości korzystające ze skryptów lub formularzy tracą te elementy — zgodnie z praktyką
  Outlook i Gmail.
- Korpus złośliwych wiadomości w testach (`packages/domain/src/html.test.ts`) jest kontrolą fazy webmaila.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
