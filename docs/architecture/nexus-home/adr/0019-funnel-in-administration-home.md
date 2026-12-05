<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0019-funnel-in-administration-home.md -->
<!-- Responsibility:   Documents 0019-funnel-in-administration-home.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0019: Lejek w administracji Home

- Status: przyjęta w kodzie 12.10.2026 (decyzja właściciela: zestawienia lejka jako panel w administracji Home, z danych Home, bez nowych usług); do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/{lejek,config}.py`, `models/funnel.py`, `api/administration.py`, `payments/services.py`, `oidc/serwis.py`, `cli.py` (`lejek`), `strona/administration.html`, `strona/components/panel-funnel/`

## Kontekst

Home nie miał żadnego interfejsu administratora platformy: administracja to `nexus-home-cli` i raport marży e-mailem, a w panelu konta są tylko administratorzy organizacji (rola z Nexusa). Właściciel chce zestawienia rejestracji, aktywacji, zakupów planów i rezygnacji (okresy, liczby, przejścia), z danych Home, bez Metabase i innych nowych usług.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Zdarzenia lejka zapisuje Home w tabeli `lejek_zdarzenia` w tych samych transakcjach, w których zmienia się stan konta: rejestracja (`api/account.py`, `api/sso.py`), aktywacja (pierwsza wymiana kodu OIDC), zakup, zmiana planu, rezygnacja, cofnięcie rezygnacji i koniec planu (różnica stanu subskrypcji w `zmien_rekord_subskrypcji`) | zdarzenie nie powstaje bez zmiany i odwrotnie; ponowione zdarzenie Stripe nie dubluje wpisu, bo nie zmienia stanu |
| 2 | Wiersz nie ma identyfikatora konta, adresu ani innych danych osoby (rodzaj, plan z i do, okres rozliczeniowy, czas) | usunięcie konta (natychmiastowe, z danymi) nie zostawia tu nic o osobie; zestawienie jest anonimową statystyką opisaną w polityce prywatności |
| 3 | Aktywacja to pierwsze zalogowanie konta do aplikacji platformy; znacznik `portal_users.aktywowane_at` zapobiega liczeniu drugi raz. Potwierdzenie adresu nie nadaje się: konto z domeną kont ma adres potwierdzony od razu | jedyny sygnał użycia konta, który zna Home |
| 4 | Panel „Lejek” pod `/administracja` (komponent `panel-lejek`: okres dzień, tydzień albo miesiąc w UTC, liczba okresów, tabele, stan bieżący; stany ładowania, błędu z ponowieniem, brak zdarzeń) i to samo zestawienie w `nexus-home-cli lejek` | wymóg panelu i droga dla administratora bez przeglądarki |
| 5 | Dostęp: zalogowane konto z adresem z `DANACO_NEXUS_1_HOME_ADMINISTRATORZY` (adresy po przecinku); pusta lista wyłącza panel (404), inne konto dostaje 403. Trasa leży pod `/api/account/administration`, bo serwer Caddy przekazuje do Home tylko `/api/account` | Home nie ma roli administratora platformy; lista w konfiguracji etapu jest najmniejszą zmianą, a model uprawnień (role w bazie) pozostaje decyzją na później |
| 6 | Zdarzeń sprzed wdrożenia nie odtwarzamy; zestawienie podaje `dane_od`, a stan bieżący (konta, aktywowane, płatne plany, rezygnacje w toku) liczy na żywo z tabel kont i subskrypcji | rekonstrukcja historii z bieżącego stanu dałaby nieprawdziwe liczby |

## Konsekwencje

- Na production trzeba ustawić `DANACO_NEXUS_1_HOME_ADMINISTRATORZY` w `nexus-home.env` (adres konta właściciela), inaczej panel nie istnieje.
- Konta aktywowane przed wprowadzeniem znacznika dostają go przy następnym logowaniu do aplikacji bez zdarzenia (mają już wcześniejsze logowanie).
- Plany nadawane ręcznie (`bez_limitu`, `pro_goscinny`) i konta startowe nie są zakupami ani rejestracjami.
- Dostęp do panelu nie wymaga drugiego składnika; zalecane jest włączenie go na koncie administratora.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
