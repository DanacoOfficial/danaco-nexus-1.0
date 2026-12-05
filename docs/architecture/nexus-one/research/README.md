<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# research — Badania kodu Chromium

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

## Cel
Notatki z badania kodu Chromium: gdzie leżą mechanizmy, które łatki i kod Nexus One zmieniają albo z których korzystają, i jakie wnioski z tego płyną dla kodu
Nexus. Opis mechanizmów powstał na wersji 154.0.8037.57 (commit `73c14f6228d7`). Ścieżki odnoszą się do drzewa przypiętej wersji 157.0.8103.78
(commit `4b3d0dabb825`, `$DANACO_NEXUS_1_PROJECT_DIR/build/nexus-one/chromium/src`) i sprawdza je skrypt
`internal-repositories/nexus-one/tools/check-chromium-paths.py` (domyślnie to
drzewo; inne wskazuje zmienna `CHROMIUM_SRC`). Stan 2026-11-15: 133 ze 133 cytowanych ścieżek istnieje w drzewie 157; ORB leży od wersji 157 w
`services/network/public/cpp/orb/` (w 154 w katalogu services/network/orb), więc na czystym drzewie 154 skrypt zgłasza tę jedną ścieżkę. Treść opisu
mechanizmów potwierdzi budowa Chromium 157 (etap następny planu wykonawczego).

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
| `sync.md` | klient i protokół Sync | człowiek | tak |
| `prefs-and-policy.md` | preferencje i zasady | człowiek | tak |
| `updater.md` | `//chrome/updater`, Omaha, CUP | człowiek | tak |
| `update-server-notes.md` | ustalenia o podpisie CUP i kluczu klienta, wymagania dla serwera aktualizacji | człowiek | tak |
| `sandbox.md` | sandbox Windows, macOS i Linux | człowiek | tak |
| `site-isolation.md` | izolacja witryn i model bezpieczeństwa stron WebUI | człowiek | tak |
| `build-system.md` | GN, Ninja, Siso i warianty budowy Nexus | człowiek | tak |

## Sprzątanie
Dokumenty odświeża się przy przejściu na nową wersję Chromium po zainstalowaniu jej drzewa na serwerze ([Procedura przejścia na nową wersję Chromium](../../../adr/nexus-one/0058-chromium-update-procedure.md));
nieaktualnych kopii nie zostawia się obok, a stare wersje zastępuje się w miejscu.

---

*Koniec dokumentu. research — Badania kodu Chromium — Nawigacja, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
