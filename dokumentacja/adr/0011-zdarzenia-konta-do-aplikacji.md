# ADR-0011: Zdarzenia konta do aplikacji (webhook `zdarzeniaKonta`) z trwałą kolejką

- Status: przyjęta w kodzie 12.10.2026 (decyzje 35 i 36); do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/zdarzenia_aplikacji.py`, `models/zdarzenia_aplikacji.py`; umowa `umowy/konta` (`zdarzeniaKonta`)

## Kontekst

Usunięcie konta i koniec zachowania danych po braku opłaty muszą dojść do Nexusa, Sync i Nexus Mail; usunięcie danych jest obowiązkiem, więc nie może zginąć przy awarii aplikacji (inaczej niż back-channel logout, ADR-0003).

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Home wysyła `POST <adres wewnętrzny aplikacji>/wewnetrzne/zdarzenia-konta` (Nexus: `/api/wewnetrzne/zdarzenia-konta`; adresy: `NEXUS_HOME_NEXUS_URL`, `…_SYNC_URL`, `…_MAIL_URL` — pętla zwrotna, bo brama publiczna tych tras nie wystawia) z nagłówkiem `X-Nexus-Sekret` (osobny sekret aplikacji: `NEXUS_HOME_NEXUS_SEKRET_PLIK`, `NEXUS_HOME_SYNC_SEKRET_PLIK`, `NEXUS_HOME_MAIL_SEKRET_PLIK`) i treścią `{id, zdarzenie, sub, czas, plan_docelowy?, limity?}` | umowa `konta` |
| 2 | Zdarzenia: `konto_usuniete` (Nexus, Mail) i `dane_ponad_plan_do_usuniecia` (Nexus, Sync, Mail); dla Sync wykonaniem `konto_usuniete` zostaje `POST /wewnetrzne/konta/{sub}/usun` (`sync_usuwanie`, ADR-poprzednie) | umowa `sync` |
| 3 | Wpis zdarzenia powstaje w tej samej transakcji co zdarzenie konta (tabela `zdarzenia_aplikacji`, bez klucza obcego do konta); `id` wpisu jest `id` zdarzenia i nie zmienia się przy ponowieniach | idempotencja po stronie aplikacji |
| 4 | Odpowiedź 200/202/204 kończy wpis; każda inna i błąd połączenia to ponowienie po 1, 10 i 60 minutach, potem co godzinę do skutku; po 20 próbach dziennik dostaje błąd, a `nexus-home-cli zdarzenia-aplikacji kontrola` (kod 1) i `nexus-home-cli kontrola` zgłaszają zaległość (ponad 48 godzin) | usunięcie danych jest obowiązkiem |
| 5 | Aplikacja bez adresu lub sekretu w konfiguracji etapu nie dostaje wysyłki; zdarzenia czekają w kolejce | etapy częściowe |

## Sekrety i odpowiedzi

- Nagłówek `X-Nexus-Sekret` niesie ten sam sekret aplikacji, który Home już zna z innych tras (Nexus: `X-Nexus-Home-Sekret`, Sync: `X-Nexus-One-Sekret`, Mail: klucz usługi Bearer); odbiorca porównuje go z tym samym plikiem. Osobny sekret na zdarzenia wymaga osobnego pliku — nie jest zrobiony.
- Odpowiedź 200 z `wykonano: false` (konto właściciela instalacji w Nexusie) jest dostarczeniem; Home przyjmuje także 202 i 204.
- Zdarzenie `dane_ponad_plan_do_usuniecia` niesie pełną mapę `limity` planu `free` (`przestrzen_mb`, `zadania_rownolegle` i pozostałe pola `LimityPlanu`).

## Konsekwencje

- Aplikacje muszą wystawić `/wewnetrzne/zdarzenia-konta` (brama nie wystawia jej na zewnątrz) i odpowiadać 200 po wykonaniu; zmiana nazw w umowie wymaga zmiany w `zdarzenia_aplikacji.py`.
- Tabela zachowuje wykonane wpisy 30 dni (bez danych osobowych poza `sub`).
