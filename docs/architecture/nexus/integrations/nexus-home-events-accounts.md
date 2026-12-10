<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/integrations/nexus-home-events-accounts.md -->
<!-- Responsibility:   Documents nexus-home-events-accounts.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Zdarzenia Nexus Home o koncie: usunięcie konta i dane ponad plan

| | |
|---|---|
| **Stan** | zaimplementowane po stronie Nexusa (12.10.2026); nadawca w Nexus Home — zakres zespołu Nexus Home, kontrakt: `contracts/accounts/openapi.yaml`, webhook `zdarzeniaKonta` |
| **Decyzje właściciela** | 33 i 34 (skrzynki), 35 (usunięcie konta), 36 (brak opłaty), 37 (poczta bez limitów), 42 (cennik przestrzeni) |
| **Kod** | `services/nexus-api/nexus/api/modules/accounts_internal.py`, `services/nexus-api/nexus/deletion_accounts.py`, `services/nexus-api/nexus/audit.py`, rewizje Alembic `0008` i `0009` |
| **Testy** | `services/nexus-api/tests/test_events_accounts_home.py`, `services/nexus-api/tests/test_deletion_accounts.py` |

## 1. Skrzynki: Nexus nie zakłada skrzynek

Konto powstaje w Nexus Home razem z adresem `nazwa@nexus.mail.pl`, który jest jednocześnie kontem użytkownika, skrzynką
e-mail i kontem przeglądarki Nexus One. Rejestracja z aplikacji Nexus Mail to ta sama rejestracja w Home. Nexus:

- nie ma trasy zakładania skrzynki (`POST /api/mail/mailboxes` i `GET /api/mail/mailboxes/check` zniknęły), usługi
  zakładania, reguł nazw, wiadomości powitalnej ani ustawienia `DANACO_NEXUS_1_MAILBOXES_ACCOUNTS`;
- odsyła do skrzynki konta: `GET /api/mail/mailboxes` zwraca `skrzynka_konta` (`adres` konta Home,
  `w_domenie_nexusa`, `panel_url` = `<DANACO_NEXUS_1_HOME_URL>/konto`), a ustawienia modułu Poczta pokazują ten adres z przyciskiem
  „Kopiuj” i odnośnikiem do konta Home;
- dalej obsługuje skrzynki założone wcześniej przez Nexusa (hasła aplikacji, eksport, usunięcie, wznowienie wstrzymanych dawniej
  i zdjęcie z nich limitów, uzgodnienie z serwerem poczty). Nowych takich skrzynek nie przybywa; ich przeniesienie do konta Home nie jest
  w zakresie Nexusa.

Klient Stalwarta (`mailboxes/client.py`) zachowuje metodę `zaloz_konto` na potrzeby atrapy w testach; produkcyjny kod jej
nie woła.

## 2. Kontrakt zdarzeń

`POST /api/internal/account-events`, pętla zwrotna, nagłówek `X-Nexus-Sekret` z osobnym sekretem
zdarzeń konta z pliku `DANACO_NEXUS_1_HOME_EVENTS_SECRET_FILE` (ADR-0011 Home: sekret na aplikację, plik Home
`sekrety/zdarzenia-nexus`; inny niż `X-Nexus-Home-Sekret` punktów rodzin i organizacji, który tu nie wystarcza; serwer Caddy
publiczna odpowiada 404 na `/api/internal`). Treść (`ZdarzenieKonta`): `id` (UUID, ten sam przy każdej próbie),
`zdarzenie`, `sub`, `czas`, a przy `dane_ponad_plan_do_usuniecia` także `plan_docelowy` i `limity` (`przestrzen_mb`,
`zadania_rownolegle`; resztę pól Nexus ignoruje).

| Odpowiedź | Znaczenie dla Home |
|---|---|
| 200 `{"wykonano": true, "usunieto": {…}}` | wykonane (także powtórzone); Home kończy wpis |
| 200 `{"wykonano": false, "powod": "konto_wlasciciela"}` | konto właściciela instalacji — dane nietykalne; 200, żeby Home nie ponawiał bez końca |
| 401 `sekret_niezgodny` | zły albo brakujący sekret |
| 409 `zadania_trwaja` | zadania konta jeszcze się zatrzymują; ponowić za chwilę |
| 422 | nieznane zdarzenie, błędne pole albo brak `limity` przy zdarzeniu 36 |

Różnice wobec umowy: ścieżka ma przedrostek `/api` (jak wszystkie wewnętrzne punkty Nexusa; adres odbiorcy w Home
wskazuje ją w całości), a idempotencja po `id` wynika z konstrukcji — powtórzone zdarzenie niczego już nie usuwa i nie
dopisuje wpisu audytu (`id` trafia do dziennika aplikacji), więc Nexus nie ma tabeli przetworzonych identyfikatorów.

## 3. `konto_usuniete` — usunięcie natychmiast

Zdarzenie uruchamia `usuwanie_konta.usun_dane_konta`: rozmowy z zadaniami i wiadomościami, pliki (dysk i S3, miniatury),
baza wiedzy z indeksem wektorowym, agenci użytkownika, strony, projekty, pamięć budów, migawki sesji, sesje i klucze
urządzeń, poczta konta, kalendarze, chmura Nexus One, skrzynki, członkostwa w rodzinach i organizacjach oraz pamięć konta
Home, a także zadania modułów twórczych (z plikami pomocniczymi) i niezaksięgowane obciążenia kredytów. Zadania w toku są
najpierw zatrzymywane (rozmowy i moduły); gdy się nie zatrzymają w 20 s, odpowiedź to 409. Zniesione jest dotychczasowe czekanie na dobowe uzgodnienie kont (`uzgodnij_konta_z_home` zostaje jako zabezpieczenie
na wypadek niedostarczonego zdarzenia).

**Wpisy dziennika audytowego konta** znikają razem z kontem (`audyt.usun_wpisy_konta`, w tej samej transakcji). Decyzja
otwarta o retencji `audit_log` przy usunięciu konta jest zamknięta decyzją 35; osobnej retencji czasowej dziennika nie
wprowadzono.

### Wyzwalacz „tylko dopisywanie” (rewizja `0008`)

Na PostgreSQL wyzwalacz `audit_log_bez_zmian` odrzucał `UPDATE` i `DELETE`. Teraz funkcja wyzwalacza
(`audit_log_tylko_dopisywanie`, `CREATE OR REPLACE`) dopuszcza `DELETE` wiersza wyłącznie wtedy, gdy zmienna transakcji
`nexus.usuwanie_konta` jest równa `owner_id` tego wiersza. Ustawia ją jedna funkcja aplikacji, `audyt.usun_wpisy_konta`
(`set_config(..., true)`, ważna do końca transakcji i zerowana zaraz po usunięciu), wołana wyłącznie z usuwania danych
konta. Skutki i granice:

- `UPDATE` nadal jest odrzucany zawsze; `DELETE` bez zmiennej albo z zmienną innego konta — też;
- zmienna dotyczy jednego konta, więc usunięcie konta A nie może skasować wpisów konta B ani wpisów bez konta;
- rewizja jest wyłącznie dodająca w sensie zgodności wstecznej (poprzednia wersja kodu nigdy nie usuwa wpisów); test
  `test_migrations_dodajace.py` dopuszcza polecenie `CREATE OR REPLACE`;
- to zabezpieczenie przed błędem aplikacji, nie przed kimś z prawem zapisu do bazy: ten, kto może wywołać `set_config`
  i `DELETE` w transakcji, ma też prawo zmienić wyzwalacz. Dostęp do bazy ogranicza rola bazy (kontrola `rola bazy`
  w `nexus-cli doctor`);
- po usunięciu zostaje jeden wpis systemowy bez konta i bez danych osobowych (`konto_usuniete`, same liczby usuniętych
  pozycji), żeby operator widział, że usunięcie zaszło; powtórzone zdarzenie go nie dubluje.

Na SQLite (testy, rozwój) wyzwalacza nie ma; ścieżka usuwania działa tak samo.

## 4. `dane_ponad_plan_do_usuniecia` — dane funkcji płatnych

Po 30 dniach braku opłaty Home przenosi konto na plan `free` (konto zostaje, także skrzynka) i wysyła zdarzenie z limitami
planu. Nexus (`usuwanie_konta.usun_dane_ponad_plan`) usuwa dane funkcji płatnych; ustalone z kodu:

| Funkcja płatna | Dane usuwane | Kiedy |
|---|---|---|
| asystent (usługa `agent`) | rozmowy, wiadomości, zadania i ich zdarzenia, zadania modułów twórczych (z plikami pomocniczymi), raporty badań, baza wiedzy (kolekcje, notatki, źródła) i jej indeks wektorowy, agenci użytkownika, działania czekające na zatwierdzenie, projekty i pamięć budów agenta, strony, migawki sesji | gdy `limity.zadania_rownolegle` = 0 (umowa: plan bez asystenta) |
| przestrzeń plików | pliki konta ponad `limity.przestrzen_mb`: zostają najstarsze do wysokości przydziału, nowsze znikają z dysku i S3, z miniaturami i fragmentami indeksu | zawsze |

Zostają: konto, ustawienia, sesje, klucze urządzeń, wpisy dziennika audytowego, obciążenia kredytów (dane rozliczeniowe), katalogi plików, poczta w module Poczta
(dane na serwerze poczty należą do Nexus Mail), rodziny i organizacje. Zdarzenie zostawia w dzienniku audytowym konta
wpis `dane_platne_usuniete` (zakres w `przedmiot`, liczby w `szczegoly`) oraz datę w `konta_home.dane_platne_usuniete_at`
(rewizja `0009`, kolumna opcjonalna). Plan `free` ma w katalogu Home przestrzeń 0 MB, więc zwykle znikają wszystkie pliki.

Pola `limity` są wymagane: brak pola nie może oznaczać „plan bezpłatny”, bo błąd w Home kasowałby dane (odpowiedź 422).

### Poza zakresem tego zdarzenia w Nexusie

- pliki w chmurze Nexus One (Nextcloud) i dane Sync ponad plan — obsługuje je serwer Sync (umowa `sync/`, odbiorca
  zdarzenia 36); Nexus nie czyta ich z tego zdarzenia;
- dane w skrzynce na serwerze poczty — poczta nie ma limitów.

## 5. Czego nie sprawdzono

Testy napisane, nie uruchomione (jedno uruchomienie na końcu prac). Wyzwalacz PostgreSQL nie ma testu na
prawdziwej bazie — sprawdza go tylko treść rewizji; do wykonania na stagingu przed production: usunięcie konta
testowego z wpisami audytu, próba `DELETE` bez zmiennej (musi się nie udać) i `UPDATE` (musi się nie udać).
Nadawca zdarzeń w Home i plik sekretu `zdarzenia-nexus` po jego stronie to zakres zespołu Nexus Home; ten sam sekret trzeba położyć po stronie Nexusa w pliku z `DANACO_NEXUS_1_HOME_EVENTS_SECRET_FILE` (prawa 600).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
