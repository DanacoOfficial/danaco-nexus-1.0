# sync/.github — Konfiguracja Dependabot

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

Plik `dependabot.yml` utrzymuje aktualność pakietów npm obszaru roboczego (cotygodniowo, do 10 otwartych zgłoszeń). Przepływów GitHub Actions nie ma
([Wydania Nexus One przez lokalną kontrolę skryptów wydań](../../docs/adr/0074-releases-through-the-local-gate.md)).

## Kto korzysta

GitHub Dependabot i osoby przeglądające jego zgłoszenia.

## Wykaz

| Plik/katalog     | Rola                                  | Kto tworzy | Trwały |
| ---------------- | ------------------------------------- | ---------- | ------ |
| `README.md`      | ten wykaz                             | człowiek   | tak    |
| `dependabot.yml` | harmonogram aktualizacji pakietów npm | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. sync/.github — Konfiguracja Dependabot — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl_
