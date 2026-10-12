# przegladarka/webui/test — Testy stron WebUI

## Cel
Testy Vitest w Chromium (z kontrolą axe) stron i modułów WebUI; próg pokrycia 95%.

## Kto korzysta
Dewelopersi stron WebUI i bramka wydań (`pnpm -C webui test`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `support.ts` | wspólne wsparcie testów (most zastępczy, montaż stron) | człowiek | tak |
| `access-blocked.test.ts`, `assistant.test.ts`, `cloud.test.ts`, `collections.test.ts`, `history.test.ts`, `newtab.test.ts`, `protection-warning.test.ts`, `welcome.test.ts` | testy poszczególnych stron | człowiek | tak |
| `settings.test.ts`, `settings-sections.test.ts` | testy strony ustawień i jej sekcji | człowiek | tak |
| `appearance.test.ts`, `workspaces.test.ts`, `layout.test.ts`, `theme.test.ts` | testy wyglądu, przestrzeni roboczych, układu i motywu | człowiek | tak |
| `document-attachments.test.ts`, `entitlements.test.ts`, `nexus-links.test.ts`, `units.test.ts` | testy modułów wspólnych | człowiek | tak |

## Sprzątanie
Testy nie zostawiają plików.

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



---

*Koniec dokumentu. przegladarka/webui/test — Testy stron WebUI

## Cel
Testy Vitest w Chromium (z kontrolą axe) stron i modułów WebUI; próg pokrycia 95%.

## Kto korzysta
Dewelopersi stron WebUI i bramka wydań (`pnpm -C webui test`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `support.ts` | wspólne wsparcie testów (most zastępczy, montaż stron) | człowiek | tak |
| `access-blocked.test.ts`, `assistant.test.ts`, `cloud.test.ts`, `collections.test.ts`, `history.test.ts`, `newtab.test.ts`, `protection-warning.test.ts`, `welcome.test.ts` | testy poszczególnych stron | człowiek | tak |
| `settings.test.ts`, `settings-sections.test.ts` | testy strony ustawień i jej sekcji | człowiek | tak |
| `appearance.test.ts`, `workspaces.test.ts`, `layout.test.ts`, `theme.test.ts` | testy wyglądu, przestrzeni roboczych, układu i motywu | człowiek | tak |
| `document-attachments.test.ts`, `entitlements.test.ts`, `nexus-links.test.ts`, `units.test.ts` | testy modułów wspólnych | człowiek | tak |

## Sprzątanie
Testy nie zostawiają plików. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*
