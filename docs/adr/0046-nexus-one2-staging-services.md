# ADR-0046: Usługi obszaru nexus-one2 na przedsionku Danaco Nexus i jedno logowanie

- Status: zaakceptowana
- Data: 2026-10-01

## Kontekst
Właściciel (1.10): „domknij braki i luki”. Po ADR-0045 brakowało: serwera Sync dla jednego
logowania, serwera listy zagrożeń i aktualizacji, kluczy CUP/OpenPGP (ADR-0040), a kompilacja
dla właściciela wskazywała nieistniejące `*.nexus-one.app`. Porty usług Nexus One uzgodnione
z Nexusem (8960/8961, 8970/8971) należą do obszaru nexus-one1, który buduje równolegle.

## Decyzja
- **Usługi:** `infrastruktura/deploy/przedsionek` — Nexus One Account (fasada OAuth/Gaia
  i wymiana tokenu Nexusa, 127.0.0.1:8980), Chromium Sync (8981), serwer aktualizacji z listą
  zagrożeń (8982). Docker Compose uruchamiany przez `nexus-one2-przedsionek.service`
  (ADR-0040 mówi „systemd jak Nexus”; usługi są obrazami z testów i E2E, a instalacja natywna
  Node/PostgreSQL obok klastra Nexusa wymagałaby jego bazy — compose daje izolację).
  Lista zagrożeń odświeżana `nexus-one2-zagrozenia.timer` (codziennie 03:20).
- **Adresy:** Danaco Nexus udostępnił trasy `test.danaco-nexus.pl/nexus-one2/{konto,sync,update}/*`
  (prefiks zdejmowany, bez Basic Auth). Konfiguracja Gaia kończy bazowe adresy „/”, bo Chromium
  rozwiązuje względem nich ścieżki względne; adres listy zagrożeń zdejmuje
  `/service/update2/json` z adresu sprawdzania aktualizacji.
- **Klucze** (ADR-0040): CUP P-256 wersja 2 i OpenPGP Ed25519 repozytoriów pakietów wygenerowane
  na danaco-nexus, prywatne w `/etc/danaco/nexus-one2/` (`root:admin 0640`), publiczne:
  `nexus_cup_public_key` w `build/args/staging.gni`, `infrastruktura/update-server/nexus-one-pakiety.asc`.
- **Jedno logowanie:** po wymianie kodu Nexusa przeglądarka od razu wymienia token (ten sam
  token dostępu ma `aud` nexus-one-sync, `id_token` tylko przy wymianie kodu) i ustawia konto
  główne Chromium z Sync (`SignInNexusAccount`). Wylogowanie z Nexusa usuwa konto Chromium.
  Wejścia Chromium do logowania (menu awatara, „Włącz synchronizację”) prowadzą do logowania
  Nexusa. Stary przepływ logowania przez portal `nexus-account` usunięty.
- **Wersja:** PATCH Nexus = 1000 + numer wydania (`overrides/chrome/VERSION`): instalator Windows
  tej samej wersji nie podmienia plików.

## Konsekwencje
- Produkcja: te same jednostki z adresami produkcyjnymi, gdy Nexus wdroży OIDC Nexus One na
  `danaco-nexus.pl` i przydzieli trasy.
- Usunięcie konta w Nexusie powiadamia serwer Sync obszaru nexus-one1 (kontrakt Nexusa);
  dla nexus-one2 użytkownik czyści dane Sync z ustawień synchronizacji Chromium (żądanie
  `ClearServerData` protokołu); powiadomienie od Nexusa — po wyborze przeglądarki przez właściciela.

## Uzupełnienie 2026-10-01 (popołudnie) — produkcja
Nexus wdrożył OIDC Nexus One na produkcji (`https://danaco-nexus.pl`), rozmowy incognito i linki
z edycją (`allow_edit`, odpowiedź `edycja`) — wydanie 20261001-093713-b2dbf7e6 — oraz trasy
`https://api.danaco-nexus.pl/nexus-one2/{konto,sync,update}/*` → 127.0.0.1:8990–8992.
- Jedna definicja stosu (`infrastruktura/deploy/stos`), etapy `przedsionek` i `produkcja`
  (`nexus-one2@<etap>.service`, lista zagrożeń `nexus-one2-zagrozenia@<etap>.timer`).
- Kompilacje dla właściciela (`win-x64`, `linux-x64`) łączą się z produkcją — logowanie własnym
  kontem Nexus; `staging.gni` tylko dla budów testowych. Wydania mają klucz CUP 2 (`release.gni`).
- Rozmowy incognito: przełącznik na nowej karcie i w panelu asystenta, zawsze włączony w oknie
  incognito; rozmowa kasowana (`DELETE`) przy nowej rozmowie i zamknięciu strony.
