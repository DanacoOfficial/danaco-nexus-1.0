# ADR-0063: Odbiorca wylogowania jednokrotnego (back-channel logout) w Sync

- Status: proponowana (nadawca w Nexus Home jeszcze nie istnieje; odbiorca zgodny z umową kont, stan „zaproponowane”)
- Data: 2026-10-11
- Powiązane: ADR-0051; rejestr decyzji 20; rozstrzygnięcie koordynatora nr 9; umowa `umowy/konta` (`przyjmijWylogowanieZaplecza`)

## Kontekst
Token dostępu Home żyje 15 minut i sam podpis nie pokazuje jego unieważnienia. Po stronie Sync było tylko sprawdzenie planu
(401 `token_revoked` po odpowiedzi 401 Home). Umowa kont przewiduje wywołanie `logout_token` (JWT `typ=logout+jwt`, ES256),
którym Home zgłasza koniec sesji aplikacjom; odbiorca istniał tylko w Nexus Mail.

## Decyzja
- Konto Nexus One (Account API) przyjmuje `POST /oauth2/backchannel-logout` (`application/x-www-form-urlencoded`,
  pole `logout_token`); adres rejestruje Home jako `backchannel_logout_uri` klientów `nexus-one-desktop` i
  `nexus-one-android` (zadanie W6 i W7).
- Token jest sprawdzany jak w umowie: podpis kluczami JWKS Home, `typ`, `iss`, `aud` (jeden z klientów Nexus One),
  claim `events` z zdarzeniem back-channel, brak `nonce`, `iat` i `jti`. Jednorazowość po `jti` (Valkey, 24 godziny);
  nieudana próba zwalnia `jti`, żeby Home mógł ponowić. Odpowiedź: 200 albo 400 (Home nie ponawia przy 400).
- Skutek: `sid` zapisuje w Valkey koniec tej sesji Home na 16 minut; samo `sub` kończy wszystkie sesje konta w Nexus One
  (odrzucenie tokenów odświeżających, lista odrzuceń tokenów dostępu) i zapisuje czas wylogowania, po którym Sync odrzuca
  tokeny Home wydane do tej chwili. Sync sprawdza oba zapisy przy każdym tokenie Home (401 `token_revoked`).
- Zdarzenie trafia do dziennika audytowego konta (`home_backchannel_logout`).

## Konsekwencje
- Wylogowanie z Home kończy Sync od razu, gdy Home zacznie wysyłać zdarzenia; do tego czasu działa sprawdzenie planu (do minuty)
  i odświeżenie sesji (około 10 minut).
- Zadania dla innych zakresów: W6 (nadawca, rejestracja `backchannel_logout_uri`), W7 (trasa `/nexus-one2/konto/oauth2/backchannel-logout`
  w bramie, aktualizacja umowy z „brak” na „jest” dla odbiorcy Sync).
- Kod: `sync/apps/api/src/oauth/backchannel-logout.service.ts`, `home/home-logout.ts`, `sync/home-token.verifier.ts`;
  testy `backchannel-logout.test.ts` napisane, nieuruchomione.
