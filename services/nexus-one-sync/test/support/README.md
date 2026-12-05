# sync/services/nexus-one-sync/test/support — Wsparcie testów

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

Uruchamianie aplikacji testowej, globalne ustawienie infrastruktury (PostgreSQL i Valkey w kontenerach, migracje) oraz atrapa Nexus Home z sesją. Katalog jest wyłączony z testów mutacyjnych, bo mutacje atrapy nic nie mówią o jakości kodu usługi
(`.quality-check.toml`).

## Kto korzysta

Testy jednostkowe i integracyjne API.

## Wykaz

| Plik/katalog      | Rola                                          | Kto tworzy | Trwały |
| ----------------- | --------------------------------------------- | ---------- | ------ |
| `README.md`       | ten wykaz                                     | człowiek   | tak    |
| `app.ts`          | budowa aplikacji testowej                     | człowiek   | tak    |
| `global-setup.ts` | start kontenerów i migracje przed przebiegiem | człowiek   | tak    |
| `home.ts`         | atrapa Nexus Home                             | człowiek   | tak    |
| `home-session.ts` | sesja atrapy Home                             | człowiek   | tak    |

## Sprzątanie

Kontenery testowe znikają po przebiegu.

---

_Koniec dokumentu. sync/services/nexus-one-sync/test/support — Wsparcie testów — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl_
