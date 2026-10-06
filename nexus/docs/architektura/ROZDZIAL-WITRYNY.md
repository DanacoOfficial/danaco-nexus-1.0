# Rozdział witryny i aplikacji

| | |
|---|---|
| **Produkt** | Danaco Nexus — aplikacja |
| **Rodzaj** | Decyzja i odsyłacz do planu |
| **Status** | W realizacji |
| **Data** | 2026-09-28 |

**Decyzja właściciela (28.09.2026):** aplikacja Nexus i witryna `danaco-nexus.pl` to osobne produkty
i osobne repozytoria git. Witryna przedstawia całą rodzinę produktów Nexus i żyje w repozytorium
`DanacoGroup/danaco-nexus-witryna` (plan: `docs/PLAN-ROZDZIALU.md` w tamtym repozytorium).

Po stronie aplikacji zostają: konta klientów portalu, panel treści i API treści, formularz kontaktowy
(API) oraz płatności. Witryna nie czyta bazy aplikacji — treści dostaje eksportem przy budowie:

```bash
deploy/nexus-cli.sh eksport-tresci-portalu --do tresci.json
```

Eksport zawiera opublikowane pozycje rodzajów `blog`, `wiedza`, `dokumentacja` i `strona`
w kolejności spisu (`backend/nexus/portal/repozytorium.py`, `eksport_dla_witryny`). Do czasu
przełączenia domeny (etap 4 planu) witrynę nadal podaje interfejs aplikacji
(`frontend/src/landing/`, `frontend/src/portal/`); po przełączeniu te części znikają z tego repozytorium.
