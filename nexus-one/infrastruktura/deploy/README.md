# infrastruktura/deploy — Wdrożenie i publikacja wydań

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
Definicja stosu etapu oraz skrypty, którymi wydanie przeglądarki (Windows, Android, Linux) trafia do katalogu wydań serwera aktualizacji, do katalogu Omaha i do wykazu pobrań strony produktu.

## Kto korzysta
Właściciel przy wydaniu i wspólne skrypty `repozytorium/wydania` (haki z `wydania/`). Kolejność wydania: [Stos etapu i wydania](stos/README.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `stos/` | stos Docker Compose etapu, jednostki systemd, ustawienia etapów | człowiek | tak |
| `wydania/` | haki wspólnych skryptów wydań (`aplikacja.sh`) | człowiek | tak |
| `publish-packages.sh` | publikacja pakietów Linux: repozytoria apt i dnf, archiwum, wpis w wykazie | człowiek | tak |
| `publish-windows.sh` | publikacja wydania Windows na przedsionek albo produkcję (instalator, CRX3, katalog Omaha) | człowiek | tak |
| `publish-android.sh` | publikacja pliku APK Androida na przedsionek albo produkcję (plik w podkatalogu etapu, kontrola podpisu kluczem wydania, wpisy `apk` i `sklep` w wykazie pobrań na produkcji) | człowiek | tak |
| `katalog-wydan.py` | zapis katalogu Omaha etapu i wykazu pobrań `wydania.json` (pliki z sumą: `--file`, strona sklepu bez pliku: `--link`) | człowiek | tak |
| `katalog-wydan-test.py` | testy `katalog-wydan.py` (`unittest`) | człowiek | tak |

## Sprzątanie
Skrypty nie zostawiają plików poza katalogiem wydań (`releases/nexus-one/repo`); stare wersje usuwa `sprzataj.sh nexus-one --wykonaj`.

---

*Koniec dokumentu. infrastruktura/deploy — Wdrożenie i publikacja wydań — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
