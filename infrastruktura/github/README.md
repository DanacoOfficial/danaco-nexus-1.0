# infrastruktura/github — Ustawienia repozytorium w GitHub

## Cel
Wzorzec ochrony gałęzi głównej (`branch-protection.json`): jedna zatwierdzająca recenzja, recenzja właściciela kodu, historia liniowa, bez wymuszonych zapisów i usuwania, rozwiązane rozmowy. Lista wymaganych kontroli
jest pusta, bo Nexus One nie używa GitHub Actions ([Wydania Nexus One przez lokalną bramkę skryptów wydań](../../docs/adr/0074-releases-through-the-local-gate.md)).

## Kto korzysta
Właściciel repozytorium przy ustawianiu ochrony gałęzi w GitHub (`gh api`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `branch-protection.json` | treść ochrony gałęzi w formacie API GitHub | człowiek | tak |

## Sprzątanie
Plik jest wzorcem; zastosowanie go w GitHub wykonuje właściciel.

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

*Koniec dokumentu. infrastruktura/github — Ustawienia repozytorium w GitHub

## Cel
Wzorzec ochrony gałęzi głównej (`branch-protection.json`): jedna zatwierdzająca recenzja, recenzja właściciela kodu, historia liniowa, bez wymuszonych zapisów i usuwania, rozwiązane rozmowy. Lista wymaganych kontroli
jest pusta, bo Nexus One nie używa GitHub Actions ([Wydania Nexus One przez lokalną bramkę skryptów wydań](../../docs/adr/0074-releases-through-the-local-gate.md)).

## Kto korzysta
Właściciel repozytorium przy ustawianiu ochrony gałęzi w GitHub (`gh api`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `branch-protection.json` | treść ochrony gałęzi w formacie API GitHub | człowiek | tak |

## Sprzątanie
Plik jest wzorcem; zastosowanie go w GitHub wykonuje właściciel. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
