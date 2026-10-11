# Podgląd stron WebUI

## Cel

Oglądanie stron Nexus One w zwykłej przeglądarce, bez budowy Chromium: strony działają na zastępczym
moście z danymi pokazowymi i na odpowiedziach usług podstawionych w `window.fetch`. Służy do przeglądu
wyglądu i do zrzutów w `docs/design/zrzuty-2026-10/`; nie jest testem ani częścią wydania.

## Kto korzysta

Projektant i wykonawca stron WebUI.

## Wykaz

| Plik/katalog         | Rola                                                  | Kto tworzy | Trwały |
| -------------------- | ----------------------------------------------------- | ---------- | ------ |
| `vite.config.ts`     | serwer deweloperski Vite na porcie 5199               | człowiek   | tak    |
| `index.html`         | punkt montowania podglądu                             | człowiek   | tak    |
| `strona.ts`          | wybór strony, języka i motywu z adresu, montaż strony | człowiek   | tak    |
| `most-pokazowy.ts`   | most przeglądarki z danymi pokazowymi                 | człowiek   | tak    |
| `dane-pokazowe.ts`   | dane pokazowe w polskim i angielskim                  | człowiek   | tak    |
| `usluga-pokazowa.ts` | odpowiedzi usług Nexus podstawione w `fetch`          | człowiek   | tak    |

## Użycie

`pnpm exec vite --config podglad/vite.config.ts`, potem
`http://localhost:5199/?page=settings&lang=pl&theme=amoled`.

Parametry: `page` (`settings`, `welcome`, `history`, `notes`, `collections`, `assistant`, `cloud`,
`newtab`, `protection-warning`), `lang` (`pl`, `en`), `theme` (`light`, `dark`, `amoled`, `midnight`),
`plan` (`pro`, `none`, `down`), `signed` (`1`, `0`), `sync` (`active`, `off`, `paused`, `error`),
`data` (`full`, `empty`). Motyw jasny wymaga jasnego schematu przeglądarki, pozostałe ciemnego.

## Sprzątanie

Katalog zostaje w repozytorium; nic w nim nie jest generowane.
