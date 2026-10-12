# infrastruktura — Usługi i wydania Nexus One

## Cel
Wszystko, co uruchamia i wydaje usługi przeglądarki Nexus One na serwerze `danaco-nexus`: stos Docker Compose etapu, serwer aktualizacji, skrypty wydań, monitoring i testy end-to-end. Konta, asystent i pliki
są usługami Danaco Nexus ([Nexus One jako część pakietu połączonych aplikacji Nexus](../docs/adr/0043-connected-nexus-suite.md)); tutaj leży tylko to, co dotyczy przeglądarki.

## Kto korzysta
Właściciel i administrator usług (wydania, cofanie, monitoring), autor wydań przeglądarki i autorzy testów na żywo. Wejście: [Wdrożenie usług](docs/deployment.md) i [Runbook usług](docs/runbook.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `deploy/` | stos etapu, jednostki systemd i skrypty publikacji wydań | człowiek | tak |
| `docs/` | wdrożenie, runbook i bramka wydań | człowiek | tak |
| `e2e/` | testy end-to-end na etapie | człowiek | tak |
| `github/` | ustawienia ochrony gałęzi w GitHub | człowiek | tak |
| `.github/` | konfiguracja Dependabot dla pakietów npm | człowiek | tak |
| `monitoring/` | kolektor OTLP i reguły alarmów | człowiek | tak |
| `scripts/` | przygotowanie hosta (wymaga roota) | człowiek | tak |
| `update-server/` | serwer aktualizacji Omaha z listą zagrożeń | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. Wynik budowy (`update-server/dist/`, `node_modules/`) jest poza repozytorium; usuwa się go przez kosz.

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

*Koniec dokumentu. infrastruktura — Usługi i wydania Nexus One

## Cel
Wszystko, co uruchamia i wydaje usługi przeglądarki Nexus One na serwerze `danaco-nexus`: stos Docker Compose etapu, serwer aktualizacji, skrypty wydań, monitoring i testy end-to-end. Konta, asystent i pliki
są usługami Danaco Nexus ([Nexus One jako część pakietu połączonych aplikacji Nexus](../docs/adr/0043-connected-nexus-suite.md)); tutaj leży tylko to, co dotyczy przeglądarki.

## Kto korzysta
Właściciel i administrator usług (wydania, cofanie, monitoring), autor wydań przeglądarki i autorzy testów na żywo. Wejście: [Wdrożenie usług](docs/deployment.md) i [Runbook usług](docs/runbook.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `deploy/` | stos etapu, jednostki systemd i skrypty publikacji wydań | człowiek | tak |
| `docs/` | wdrożenie, runbook i bramka wydań | człowiek | tak |
| `e2e/` | testy end-to-end na etapie | człowiek | tak |
| `github/` | ustawienia ochrony gałęzi w GitHub | człowiek | tak |
| `.github/` | konfiguracja Dependabot dla pakietów npm | człowiek | tak |
| `monitoring/` | kolektor OTLP i reguły alarmów | człowiek | tak |
| `scripts/` | przygotowanie hosta (wymaga roota) | człowiek | tak |
| `update-server/` | serwer aktualizacji Omaha z listą zagrożeń | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. Wynik budowy (`update-server/dist/`, `node_modules/`) jest poza repozytorium; usuwa się go przez kosz. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
