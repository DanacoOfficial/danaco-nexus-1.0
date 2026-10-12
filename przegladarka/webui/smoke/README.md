# przegladarka/webui/smoke — Test dymny i pomiary

## Cel
Test dymny zbudowanej przeglądarki (strona wersji, User-Agent, brak ruchu do Google przy starcie, przez protokół DevTools) i pomiary wydajności ([Pomiary wydajności](../../docs/performance.md)).

## Kto korzysta
Autorzy wydań (`pnpm -C webui smoke <binarka>`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `verify-browser.mjs` | test dymny zbudowanej binarki | człowiek | tak |
| `measure-performance.mjs` | pomiar zimnego startu, nowej karty i pamięci | człowiek | tak |

## Sprzątanie
Skrypty zakładają profile w katalogach tymczasowych i usuwają je po przebiegu.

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

*Koniec dokumentu. przegladarka/webui/smoke — Test dymny i pomiary

## Cel
Test dymny zbudowanej przeglądarki (strona wersji, User-Agent, brak ruchu do Google przy starcie, przez protokół DevTools) i pomiary wydajności ([Pomiary wydajności](../../docs/performance.md)).

## Kto korzysta
Autorzy wydań (`pnpm -C webui smoke <binarka>`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `verify-browser.mjs` | test dymny zbudowanej binarki | człowiek | tak |
| `measure-performance.mjs` | pomiar zimnego startu, nowej karty i pamięci | człowiek | tak |

## Sprzątanie
Skrypty zakładają profile w katalogach tymczasowych i usuwają je po przebiegu. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*
