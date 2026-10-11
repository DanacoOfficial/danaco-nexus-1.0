# ADR-0033: Panel rodzica i dostarczanie filtra rodzinnego

- Status: zaakceptowana; panel rodzica (portal Account) usunięty w ADR-0051, a panel rodzica i dostarczanie filtra
  zastąpione przez ADR-0059 (zarządzanie w Nexus Home i Nexusie, filtr jako zasady Chromium). API
  `sync/apps/api/src/family` zostało jako zaślepka (zapisy 410, odczyty puste)
- Data: 2026-09-30

## Kontekst
Profil rodzinny (ADR-0028) filtruje nawigację według prefów `nexus.family.*`, synchronizowanych
typem PREFERENCES. Rodzic musi ustawiać filtr z Nexus Account na kontach dziecka, a dziecko nie może
go zdjąć — ani w przeglądarce, ani czyszcząc dane Sync.

## Decyzja
- Powiązanie: rodzic tworzy jednorazowy kod (10 znaków, 15 min, w bazie tylko SHA-256), dziecko wpisuje
  go zalogowane na swoim koncie (`POST /v1/me/family/accept`). Konto nie może być dzieckiem samego
  siebie ani rodzica, który jest jego dzieckiem. Wielu rodziców na dziecko, jeden filtr na dziecko.
- Źródło prawdy: tabele `family_links` i `family_filters`. Serwer zapisuje z nich encje PREFERENCES
  w magazynie Sync dziecka (`nexus.profile.kind = "family"`, tryb, listy hostów; wartości jako JSON
  `base::Value`, hash tagu = `base64(SHA1(pusty PREFERENCES + nazwa))` jak `ClientTagHash`). Encje są
  odtwarzane przy każdym utworzeniu magazynu, więc wyczyszczenie danych Sync (portal lub przeglądarka)
  ich nie usuwa.
- Commit z przeglądarki dziecka zmieniający lub usuwający zarządzany pref dostaje `CONFLICT`, a serwer
  nadaje encji nową wersję — kolejne GetUpdates zwraca ją urządzeniu i przeglądarka przyjmuje wartość
  serwera.
- Samo powiązanie ustawia profil rodzinny z pustą listą blokowanych (nic nie jest blokowane, dopóki
  rodzic nie zapisze filtra) — dziecko widzi nadzór od razu, treść filtruje dopiero zapisany filtr.
- Hosty normalizowane jak `NormalizeFilterHost` w przeglądarce; lista dozwolonych nie może być pusta.
- Konto dziecka z hasłem Sync (custom passphrase): serwer nie może zapisać czytelnych prefów, więc
  `PUT …/filter` i przyjęcie zaproszenia zwracają 409 `sync_passphrase_set`; konta dzieci używają
  szyfrowania keystore.
- Odłączenie ostatniego rodzica nie zdejmuje filtra — profil zostaje rodzinny z ostatnim filtrem
  (zdjęcie nadzoru nie może się stać po cichu na urządzeniach dziecka).
- Każda zmiana w dzienniku audytu rodzica i dziecka.

## Konsekwencje
- Po stronie przeglądarki: `sync_integration_tests` `FamilyPrefsSyncTest` wstrzykuje do FakeServer
  prefy o dokładnie takich wartościach, jakie pisze serwer, i sprawdza rodzaj profilu i filtr w obu
  trybach Sync (`kSyncTheFeature`, `kSyncTransportOnly`) bez dodatkowych flag — oba przechodzą.
- Testy integracyjne: powiązanie, walidacja, dostarczenie przez GetUpdates, odrzucenie commitu dziecka,
  odtworzenie po wyczyszczeniu, obce konta (404), kod wygasły, hasło Sync.
- Widok w portalu Account: sekcja „Rodzina” (kod zaproszenia, lista dzieci, edycja filtra).
