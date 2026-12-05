<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus-one-stack/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# infrastruktura — Usługi i wydania Nexus One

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
Wszystko, co uruchamia i wydaje usługi przeglądarki Nexus One na serwerze produkcyjnym: stos Docker Compose etapu, serwer aktualizacji, skrypty wydań, monitoring i testy end-to-end. Konta, asystent i pliki
są usługami Danaco Nexus ([Nexus One jako część pakietu połączonych aplikacji Nexus](../../docs/adr/nexus-one/0043-connected-nexus-suite.md)); tutaj leży tylko to, co dotyczy przeglądarki.

## Kto korzysta
Właściciel i administrator usług (wydania, cofanie, monitoring), autor wydań przeglądarki i autorzy testów na żywo. Wejście: [Wdrożenie usług](../../docs/runbooks/nexus-one/deployment.md) i [Runbook usług](../../docs/runbooks/nexus-one/runbook.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `deploy/` | stos etapu, jednostki systemd i skrypty publikacji wydań | człowiek | tak |
| `docs/` | wdrożenie, runbook i kontrola wydań | człowiek | tak |
| `e2e/` | testy end-to-end na etapie | człowiek | tak |
| `github/` | ustawienia ochrony gałęzi w GitHub | człowiek | tak |
| `.github/` | konfiguracja Dependabot dla pakietów npm | człowiek | tak |
| `monitoring/` | kolektor OTLP i reguły alarmów | człowiek | tak |
| `scripts/` | przygotowanie hosta (wymaga roota) | człowiek | tak |
| `update-server/` | serwer aktualizacji Omaha z listą zagrożeń | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. Wynik budowy (`update-server/dist/`, `node_modules/`) jest poza repozytorium; usuwa się go przez kosz.

---

*Koniec dokumentu. infrastruktura — Usługi i wydania Nexus One — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
