# przegladarka/webui — Strony WebUI przeglądarki

|               |                                                                                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Produkt**   | Nexus One                                                                                                                                                                                          |
| **Rodzaj**    | Przeglądarka internetowa z asystentem Nexus                                                                                                                                                        |
| **Opis**      | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o.                                                                                                                                                                    |
| **Twórca**    | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz)                                                                                                                                              |
| **Wersja**    | 1.0                                                                                                                                                                                                |
| **Status**    | Deweloperski                                                                                                                                                                                       |
| **Data**      | 2026-10-12                                                                                                                                                                                         |

## Cel

Strony Nexus One w Lit budowane przez Vite do `dist` i pakowane przez GRIT: nowa karta, ustawienia, powitanie, panele boczne (asystent, Cloud, kolekcje, notatki, historia), ostrzeżenie ochrony i blokada dostępu
([Budowa stron WebUI i panel boczny](../../../docs/adr/nexus-one/0026-webui-build-and-side-panel.md)). Strony korzystają z systemu projektowego (`../../nexus-one-design-system-storybook`).

## Kto korzysta

Dewelopersi stron WebUI i projektanci. Panel boczny: [Panel boczny](../docs/sidebar.md).

## Wykaz

| Plik/katalog                                                                                                                   | Rola                                                     | Kto tworzy   | Trwały |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- | ------------ | ------ |
| `README.md`                                                                                                                    | ten wykaz                                                | człowiek     | tak    |
| `src/`                                                                                                                         | kod stron i wspólne moduły                               | człowiek     | tak    |
| `test/`                                                                                                                        | testy Vitest w Chromium                                  | człowiek     | tak    |
| `smoke/`                                                                                                                       | test dymny zbudowanej przeglądarki i pomiary wydajności  | człowiek     | tak    |
| `podglad/`                                                                                                                     | podgląd stron w zwykłej przeglądarce z danymi pokazowymi | człowiek     | tak    |
| `BUILD.gn`                                                                                                                     | cel pakowania `dist` przez GRIT                          | człowiek     | tak    |
| `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`                                                                        | pakiet i polityki łańcucha dostaw pnpm                   | pnpm         | tak    |
| `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `eslint.config.js`, `.prettierrc.json`, `.prettierignore`, `.gitignore` | konfiguracja narzędzi                                    | człowiek     | tak    |
| `dist/`                                                                                                                        | wynik budowy Vite, poza repozytorium                     | `pnpm build` | nie    |

## Sprzątanie

`dist/` i `node_modules/` są poza repozytorium. Po zmianie `src` przebudowuje się `dist` przed budową Chromium (robi to `scripts/build.sh`), inaczej binarka ma stare strony.

---

_Koniec dokumentu. przegladarka/webui — Strony WebUI przeglądarki — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl_
