# infrastruktura/deploy/wydania — Haki wspólnych skryptów wydań

## Cel
Plik `aplikacja.sh` dostarcza wspólnym skryptom `repozytorium/wydania` kroki specyficzne dla Nexus One: bramkę (lint, typy, testy, kontrola skryptów i plików compose), budowę obrazów, kontrole etapu, test dymny
i sprzątanie obrazów ([Wydania Nexus One przez lokalną bramkę skryptów wydań](../../../docs/adr/0074-releases-through-the-local-gate.md)).

## Kto korzysta
Wspólne skrypty wydań (`zbuduj.sh`, `wypchnij.sh`, `cofnij.sh`, `dym.sh`, `sprzataj.sh`); autor zmian bramki. Opis kroków: [Bramka wydań](../../docs/bramka-wydan.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `aplikacja.sh` | haki wydań Nexus One (funkcje wywoływane przez wspólne skrypty) | człowiek | tak |

## Sprzątanie
Plik nie tworzy plików; obrazy i wersje porządkuje `sprzataj.sh nexus-one`.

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

*Koniec dokumentu. infrastruktura/deploy/wydania — Haki wspólnych skryptów wydań

## Cel
Plik `aplikacja.sh` dostarcza wspólnym skryptom `repozytorium/wydania` kroki specyficzne dla Nexus One: bramkę (lint, typy, testy, kontrola skryptów i plików compose), budowę obrazów, kontrole etapu, test dymny
i sprzątanie obrazów ([Wydania Nexus One przez lokalną bramkę skryptów wydań](../../../docs/adr/0074-releases-through-the-local-gate.md)).

## Kto korzysta
Wspólne skrypty wydań (`zbuduj.sh`, `wypchnij.sh`, `cofnij.sh`, `dym.sh`, `sprzataj.sh`); autor zmian bramki. Opis kroków: [Bramka wydań](../../docs/bramka-wydan.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `aplikacja.sh` | haki wydań Nexus One (funkcje wywoływane przez wspólne skrypty) | człowiek | tak |

## Sprzątanie
Plik nie tworzy plików; obrazy i wersje porządkuje `sprzataj.sh nexus-one`. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*
