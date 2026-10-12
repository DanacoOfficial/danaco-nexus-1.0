# infrastruktura/scripts — Przygotowanie hosta

## Cel
Skrypt `host-prereqs.sh` instaluje wymagania hosta, które potrzebują roota: silnik Docker z wtyczką compose (`docker`) i zależności budowy Chromium (`chromium-deps`). Uruchamia się go tylko na wyraźne polecenie właściciela.

## Kto korzysta
Właściciel serwera `danaco-nexus` ([Wdrożenie usług](../docs/deployment.md)).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `host-prereqs.sh` | instalacja wymagań hosta (`docker`, `chromium-deps`) | człowiek | tak |

## Sprzątanie
Skrypt nie zostawia plików tymczasowych.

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

*Koniec dokumentu. infrastruktura/scripts — Przygotowanie hosta

## Cel
Skrypt `host-prereqs.sh` instaluje wymagania hosta, które potrzebują roota: silnik Docker z wtyczką compose (`docker`) i zależności budowy Chromium (`chromium-deps`). Uruchamia się go tylko na wyraźne polecenie właściciela.

## Kto korzysta
Właściciel serwera `danaco-nexus` ([Wdrożenie usług](../docs/deployment.md)).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `host-prereqs.sh` | instalacja wymagań hosta (`docker`, `chromium-deps`) | człowiek | tak |

## Sprzątanie
Skrypt nie zostawia plików tymczasowych. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
