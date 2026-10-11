# ADR-0062: Dostęp do Sync a plan płatny; pozostałości kont w Sync

- Status: proponowana (interpretacja zgodna z rejestrem decyzji; potwierdza właściciel w raporcie końcowym)
- Data: 2026-10-11
- Powiązane: ADR-0043, ADR-0051, ADR-0059; rejestr decyzji 19, 20, 21, 31

## Kontekst
Pozycja 20 rejestru: każde aktywne konto ma dostęp do Nexusa, Nexus One i Nexus Mail. Pozycja 21: w przeglądarce
działają tylko aktywne plany płatne (próbne i gość dostają 402). Pozycja 19: plany i płatności wyłącznie w Nexus Home.
Pytania audytu: czy Sync ma odrzucać konta bez planu płatnego, czy ma zostać punkt `/v1/me/sync` po usunięciu
portalu, co z nieużywanymi tabelami (hasła, TOTP, passkeys, organizacje, płatności, `subscriptions`).

## Decyzja
1. **Dostęp i plan to dwie warstwy.** Logowanie, wymiana tokenu i Sync wymagają `dostep` z Home (pozycja 20,
   `oauth.service.ts`). Bramkę planu płatnego (pozycja 21) egzekwuje API Nexusa odpowiedzią 402 dla asystenta i
   plików. Sync nie odrzuca kont według planu; plan z Home jest tylko informacją (`Principal.plan`, `Principal.limits`).
   Bramka planu w Sync została odrzucona: byłaby drugą polityką planów obok Home (pozycje 19, 20).
2. **Punkty `/v1/me/sync` i `/v1/me/family/*` zostają.** Zakres `nexus.account` mapuje `SCOPE_AUDIENCES`
   (`tokens.service.ts`), więc fasada może wydać taki token na odświeżeniu, a testy kontraktu i OpenAPI na nich
   polegają. Zaślepki rodzin (410) chronią starych klientów. Usunięcie kontrolera byłoby usunięciem funkcji bez
   odpowiednika w testach klientów (rozdz. 5.2 pkt 5); wewnętrzne punkty Sync dla Home są dodatkiem, nie zamiennikiem.
3. **Tabele zostają** (rodziny, hasła, TOTP, passkeys, organizacje, płatności, `subscriptions`): usunięcie jest
   nieodwracalne i należy do właściciela (pozycja 31 dla rodzin, ADR-0051 dla reszty). Kolumna
   `account.subscriptions.plan` ma od migracji `0005` zestaw planów Home; nic jej nie zapisuje ani nie czyta.
4. **Zapas `PLAN_LIMITS`** w `packages/service-kit/src/plans.ts` jest kopią katalogu Home używaną, gdy odpowiedź Home
   nie ma `limity`; zmienia się razem z katalogiem Home i nie jest drugim źródłem planów.

5. **Odczyt uprawnień (`/api/nexus-one/uprawnienia`) zostaje po stronie stron WebUI** (ustawienia czytają plan przy
   otwarciu i co 15 minut, asystent i nowa karta reagują na 402 z przyciskiem planów, ADR-0054 pkt 3). Odczyt w procesie
   przeglądarki bez otwartej strony nie miałby odbiorcy w interfejsie, więc byłby martwym kodem (brak atrap); wraca, gdy
   pojawi się funkcja, która go potrzebuje (np. powiadomienie o końcu planu). Wariant zastępczy punktu N-03 rejestru A1.

## Konsekwencje
- Umowa `Dostep` (W6) pozostaje jedynym miejscem definicji dostępu i planu.
- Gdyby właściciel chciał blokować Sync na kontach bez planu płatnego, wymaga to nowej decyzji i zmiany umowy `Dostep`.
