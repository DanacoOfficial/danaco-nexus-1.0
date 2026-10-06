# ADR-0047: Domknięcie luk z decyzji właściciela (edycja w Cloud, kalendarz, apt, Google SB)

- Status: zaakceptowana
- Data: 2026-10-01

## Kontekst
Właściciel zapytał (1.10), czy wszystkie wybrane i dopisane funkcje są wdrożone. Luki niezależne
od sprzętu (Mac) i od decyzji poza projektem: edycja plików bezpośrednio w chmurze Nexusa
(w przeglądarce tylko pobieranie), repozytorium apt podpisane kluczem OpenPGP (klucz był, repozytorium
nie), Google Safe Browsing jako wybór użytkownika (ADR-0040 pkt 3: „otwarte listy + wybór Google”).
Nexus udostępnił w E2 kalendarz (`GET /api/nexus-one/kalendarz/nastepne`, zakres `nexus.calendar`).

## Decyzja
- **Edycja w Cloud:** pliki tekstowe (rozszerzenia tekstowe albo `text/*`, do 2 MB) mają w panelu
  przycisk „Edytuj”: treść w edytorze panelu, zapis `PUT /api/cloud/plik` z `If-Match` = SHA-256
  wczytanej treści. Gdy plik zmienił się w Nexusie, zapis nic nie nadpisuje: panel pokazuje to
  i daje „Wczytaj nowszą wersję” albo „Zapisz mimo to” (poprzednia treść zostaje w wersjach
  pliku). Pozostałe pliki — pobranie albo „Otwórz w Nexusie” (`/m/cloud`).
- **Kalendarz na nowej karcie** („przenikanie”, ADR-0043): karta „Dziś w kalendarzu” z do trzech
  wydarzeń do końca dnia; kliknięcie otwiera moduł kalendarza Nexusa. Bez planu, zakresu albo
  kalendarza karty nie ma. Przeglądarka prosi o zakres `nexus.calendar`.
- **Repozytorium apt:** `infrastruktura/deploy/publish-packages.sh` buduje repozytorium z pakietów
  `.deb` i podpisuje `InRelease`/`Release.gpg` kluczem pakietów; serwery aktualizacji podają je
  pod `<adres aktualizacji>/repo/` (nigdy poza katalogiem repozytorium).
- **Google Safe Browsing:** przełącznik w ustawieniach ochrony obok otwartych list. Włącza
  ochronę Safe Browsing Chromium (`safebrowsing.enabled`). Działa tylko w budowie z kluczem
  Google API (`google_api_key`, ADR-0010 zostawia go pustym) — bez klucza przełącznik jest
  nieaktywny z wyjaśnieniem. Klucz to decyzja właściciela (BLOCKERS B-02/B-03).
- **Repozytorium yum/dnf:** `scripts/package.sh` buduje też `.rpm` (`build/linux/nexus-one.spec.in`,
  to samo drzewo co `.deb`); `publish-packages.sh` podpisuje pakiety (`rpmsign`), indeksuje je
  `createrepo_c` w kontenerze Fedory i podpisuje `repomd.xml`; plik `nexus-one.repo` dla dnf.
