# ADR-0070: Natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home

- Status: zaakceptowana (decyzja właściciela z 12.10.2026, pozycja 35 rejestru)
- Data: 2026-10-12
- Powiązane: ADR-0051, ADR-0059, ADR-0062; rejestr decyzji 24, 31, 35

## Kontekst
Wcześniej usunięcie konta w Home kasowało w Sync tylko magazyn synchronizacji i urządzenia Sync (`deleteAccountData`);
konto lokalne, sesje, powiązanie z Home, pozostałe urządzenia i wpisy dziennika audytowego zostawały, a samo usunięcie
dopisywało do dziennika wpis `sync_data_cleared`. Decyzja 35: konto użytkownika i wszystkie jego dane, we wszystkich
aplikacjach, także wpisy dziennika audytowego, są usuwane natychmiast, bez karencji.

## Decyzja
- `POST /wewnetrzne/konta/{sub}/usun` (sekret `X-Nexus-One-Sekret`, wywołuje kolejka usunięć Home, ADR-0051) usuwa konto
  Nexus One powiązane z `sub`: najpierw unieważnia otwarte sesje (tokeny dostępu przestają działać od razu przez listę
  odrzuceń w Valkey), potem kasuje wiersz `account.accounts`. Wszystkie tabele wskazujące na konto mają `ON DELETE CASCADE`,
  więc znikają: magazyn Sync i jego elementy, wszystkie urządzenia, sesje i tokeny odświeżania, powiązanie z Home,
  rodziny, subskrypcje, kody autoryzacji, dziennik audytowy.
- Usunięcie nie zapisuje nic w dzienniku audytowym: wpis byłby jedynym śladem konta. Odpowiedź to nadal 204, także dla
  nieznanego `sub` i przy powtórzeniu (idempotencja kolejki Home).
- Sync nie ma karencji. Okres karencji (jeśli jest) jest po stronie Home: kolejka usunięć wysyła wywołanie w chwili, gdy
  Home uzna konto za usunięte (`NEXUS_HOME_SYNC_ODSTEP_S` to jedyne opóźnienie).
- Kod: `sync/apps/api/src/accounts/account-erasure.service.ts`; test integracyjny `sync-internal.test.ts`.

## Konsekwencje
- Pozycja 31 (stare tabele rodzin zostają, nic ich nie czyta) dotyczy tabel i danych kont, które istnieją; wiersze
  usuwanego konta znikają razem z kontem.
- `SyncService.deleteAccountData` usunięta (nieużywana). Umowa `umowy/sync` (opis `usunDaneKonta`: „inne urządzenia konta
  zostają”, audyt `sync_data_cleared`) wymaga aktualizacji przez W7: konto i wszystkie dane, bez audytu.
- Czyszczenie danych Sync na prośbę osoby (`DELETE /wewnetrzne/konta/{sub}/sync`) zostaje bez zmian i nadal zapisuje
  audyt `home_panel`, bo konto istnieje dalej.
