# docs/research — Badania kodu Chromium 154.0.8037.57

## Cel
Notatki z badania kodu Chromium w wersji, na której powstała nakładka Nexus One (154.0.8037.57): gdzie leżą mechanizmy, które nakładka zmienia albo z których
korzysta, i jakie wnioski z tego płyną dla kodu Nexus. Wszystkie ścieżki odnoszą się do drzewa `chromium/src` w tej wersji (commit `73c14f6228d7`) i są sprawdzane
skryptem `./tools/check-chromium-paths.py`. Przypięcie na Chromium 156 ([Przejście na Chromium 156](../adr/0073-chromium-156.md)) nie odświeżyło notatek, bo drzewa 156 nie ma na serwerze.

## Kto korzysta
Deweloperzy nakładki przy zmianach łatek i kodu `//nexus`; wydawca przy przejściu na nową wersję Chromium. Dokumenty pisze deweloper, skrypt sprawdza tylko istnienie
cytowanych ścieżek.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `environment.md` | host budujący, narzędzia i przypięta wersja Chromium | człowiek | tak |
| `multiprocess-architecture.md` | procesy, Mojo, usługi; gdzie umieszczać kod Nexus | człowiek | tak |
| `rendering-pipeline.md` | Blink, cc, Viz; wydajność i animacje ramy | człowiek | tak |
| `profiles.md` | profile i usługi na profil | człowiek | tak |
| `extensions.md` | rozszerzenia Manifest V3 i sklep | człowiek | tak |
| `sync.md` | silnik i protokół Sync | człowiek | tak |
| `prefs-and-policy.md` | preferencje i zasady | człowiek | tak |
| `updater.md` | `//chrome/updater`, Omaha, CUP | człowiek | tak |
| `update-server-notes.md` | ustalenia o podpisie CUP i kluczu klienta, wymagania dla serwera aktualizacji | człowiek | tak |
| `sandbox.md` | piaskownica Windows, macOS i Linux | człowiek | tak |
| `site-isolation.md` | izolacja witryn i model bezpieczeństwa stron WebUI | człowiek | tak |
| `build-system.md` | GN, Ninja, Siso i warianty budowy Nexus | człowiek | tak |

## Sprzątanie
Dokumenty odświeża się przy przejściu na nową wersję Chromium po zainstalowaniu jej drzewa na serwerze ([Procedura przejścia na nową wersję Chromium](../adr/0058-chromium-update-procedure.md));
nieaktualnych kopii nie zostawia się obok, a stare wersje zastępuje się w miejscu.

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

*Koniec dokumentu. docs/research — Badania kodu Chromium 154.0.8037.57

## Cel
Notatki z badania kodu Chromium w wersji, na której powstała nakładka Nexus One (154.0.8037.57): gdzie leżą mechanizmy, które nakładka zmienia albo z których
korzysta, i jakie wnioski z tego płyną dla kodu Nexus. Wszystkie ścieżki odnoszą się do drzewa `chromium/src` w tej wersji (commit `73c14f6228d7`) i są sprawdzane
skryptem `./tools/check-chromium-paths.py`. Przypięcie na Chromium 156 ([Przejście na Chromium 156](../adr/0073-chromium-156.md)) nie odświeżyło notatek, bo drzewa 156 nie ma na serwerze.

## Kto korzysta
Deweloperzy nakładki przy zmianach łatek i kodu `//nexus`; wydawca przy przejściu na nową wersję Chromium. Dokumenty pisze deweloper, skrypt sprawdza tylko istnienie
cytowanych ścieżek.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `environment.md` | host budujący, narzędzia i przypięta wersja Chromium | człowiek | tak |
| `multiprocess-architecture.md` | procesy, Mojo, usługi; gdzie umieszczać kod Nexus | człowiek | tak |
| `rendering-pipeline.md` | Blink, cc, Viz; wydajność i animacje ramy | człowiek | tak |
| `profiles.md` | profile i usługi na profil | człowiek | tak |
| `extensions.md` | rozszerzenia Manifest V3 i sklep | człowiek | tak |
| `sync.md` | silnik i protokół Sync | człowiek | tak |
| `prefs-and-policy.md` | preferencje i zasady | człowiek | tak |
| `updater.md` | `//chrome/updater`, Omaha, CUP | człowiek | tak |
| `update-server-notes.md` | ustalenia o podpisie CUP i kluczu klienta, wymagania dla serwera aktualizacji | człowiek | tak |
| `sandbox.md` | piaskownica Windows, macOS i Linux | człowiek | tak |
| `site-isolation.md` | izolacja witryn i model bezpieczeństwa stron WebUI | człowiek | tak |
| `build-system.md` | GN, Ninja, Siso i warianty budowy Nexus | człowiek | tak |

## Sprzątanie
Dokumenty odświeża się przy przejściu na nową wersję Chromium po zainstalowaniu jej drzewa na serwerze ([Procedura przejścia na nową wersję Chromium](../adr/0058-chromium-update-procedure.md));
nieaktualnych kopii nie zostawia się obok, a stare wersje zastępuje się w miejscu. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
