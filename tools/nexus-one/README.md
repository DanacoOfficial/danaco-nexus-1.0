# tools — Narzędzia repozytorium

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
Narzędzia kontroli dokumentacji i środowisko deweloperskie tego hosta.

## Kto korzysta
Dewelopersi i autorzy dokumentacji.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `check-chromium-paths.py` | sprawdza, czy każda ścieżka źródeł Chromium cytowana w `docs/research` istnieje w przypiętym drzewie (wyjście 1 wypisuje brakujące) | człowiek | tak |
| `check-mermaid.py` | renderuje bloki `mermaid` z podanych plików Markdown przez `mmdc` i kończy się błędem przy pierwszej awarii | człowiek | tak |
| `dev-env.sh` | zmienne środowiska deweloperskiego tego hosta (magazyn pnpm i przeglądarki Playwright poza `~`) | człowiek | tak |

## Sprzątanie
Narzędzia nie zostawiają plików poza `$TMPDIR`.

---

*Koniec dokumentu. tools — Narzędzia repozytorium — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
