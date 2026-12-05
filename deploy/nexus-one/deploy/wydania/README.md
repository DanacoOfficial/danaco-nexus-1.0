# infrastruktura/deploy/wydania — Haki wspólnych skryptów wydań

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

## Cel
Plik `aplikacja.sh` dostarcza wspólnym skryptom `repozytorium/wydania` kroki specyficzne dla Nexus One: kontrolę (lint, typy, testy, kontrola skryptów i plików compose), budowę obrazów, kontrole etapu, test dymny
i sprzątanie obrazów ([Wydania Nexus One przez lokalną kontrolę skryptów wydań](../../../../docs/adr/nexus-one/0074-releases-through-the-local-gate.md)).

## Kto korzysta
Wspólne skrypty wydań (`build.sh`, `promote.sh`, `rollback.sh`, `smoke-test.sh`, `prune.sh`); autor zmian kontroli. Opis kroków: [Kontrola wydań](../../docs/kontrola-wydan.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `aplikacja.sh` | haki wydań Nexus One (funkcje wywoływane przez wspólne skrypty) | człowiek | tak |

## Sprzątanie
Plik nie tworzy plików; obrazy i wersje porządkuje `prune.sh nexus-one`.

---

*Koniec dokumentu. infrastruktura/deploy/wydania — Haki wspólnych skryptów wydań — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*
