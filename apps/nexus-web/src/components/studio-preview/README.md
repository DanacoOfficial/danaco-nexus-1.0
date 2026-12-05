<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-web/src/components/studio-preview/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# components/studio-preview — podgląd ekranu piaskownicy studia projektowego

## Cel
Pokazuje klientowi na żywo ekran piaskownicy studia, w której asystent pracuje nad znakiem, makietą, modelem 3D,
animacją albo filmem. Obraz idzie przez noVNC (`@novnc/novnc`) strumieniem WebSocket tej samej witryny
(`api/modules/studio_preview.py`); klient jest w trybie „tylko podgląd”, a hasło VNC pobiera osobnym
zapytaniem po zalogowaniu.

## Kto korzysta
Panel „Studio” okna roboczego (`shell/panels/content-panel-view.tsx`, zawartość `podglad-studia`) otwierany
przyciskiem „Pokaż ekran studia” w kroku narzędzia `srodowisko` ze strefą `design-studio` (`components/turns.tsx`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `preview-studio.tsx` | karty piaskownic konta i ekran sesji (noVNC), stany łączenia, rozłączenia i błędu | deweloper | tak |
| `channel-studio.ts` | zapytania do API: lista piaskownic, hasło, adres strumienia | deweloper | tak |
| `studio-preview.css` | style komponentu, przedrostek klas `studio-podglad-`, tylko tokeny motywu | deweloper | tak |
| `preview-studio.test.tsx`, `channel-studio.test.ts` | testy komponentu i warstwy API | deweloper | tak |
| `README.md` | opis komponentu | deweloper | tak |

## Punkty styku
- API: `GET /api/studio/sandboxes`, `GET /api/studio/conversations/{rozmowa}/sandboxes/{rodzaj}/access`,
  WebSocket `/api/studio/conversations/{rozmowa}/sandboxes/{rodzaj}/ws`.
- Lista piaskownic odświeża się co 4 s, gdy karta przeglądarki jest widoczna; zakończona piaskownica znika z listy.
- Deklaracje typów używanej części noVNC: `src/no-vnc.d.ts`.

## Sprzątanie
Komponent nie zapisuje niczego w przeglądarce. Odmontowanie rozłącza ekran.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
