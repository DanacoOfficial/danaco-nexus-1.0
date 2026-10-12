# ADR-0072: Konto przeglądarki to konto Nexus Home z adresem @nexus.mail.pl; rejestracja tylko w Home

- Status: zaakceptowana (decyzje właściciela z 12.10.2026, pozycje 33 i 34 rejestru)
- Data: 2026-10-12
- Powiązane: ADR-0043, ADR-0045, ADR-0051; rejestr decyzji 19, 20, 33, 34

## Kontekst
Konto zaczyna się w Nexus Home: rejestracja tworzy konto z adresem `*@nexus.mail.pl`, które jest jednocześnie kontem
użytkownika, skrzynką e-mail i kontem przeglądarki Nexus One; przy rejestracji wybiera się plan (decyzja 33). Rejestracja
z aplikacji Nexus Mail to ta sama rejestracja w Home (decyzja 34). Przeglądarka nie ma własnej rejestracji od ADR-0051,
ale jej teksty mówiły o „koncie Nexus” bez wskazania, gdzie je założyć.

## Decyzja
- Przeglądarka nie rejestruje kont. Strona powitalna i ustawienia (konto niezalogowane) pokazują obok „Zaloguj się”
  przycisk „Załóż konto”, który otwiera `<wystawca>/zaloz-konto` w Nexus Home, oraz zdanie, że adres `@nexus.mail.pl`
  jest kontem, skrzynką e-mail i kontem przeglądarki.
- Tekst zachęty do logowania mówi o koncie Nexus z adresem `@nexus.mail.pl`; komunikat profilu zarządzanego odsyła do
  Nexus Home (nie do „Nexus Account”). Zarządzanie kontem prowadzi do `/portal/konto` w Home (bez zmian).
- Plan wybierany przy rejestracji jest sprawą Home; przeglądarka pokazuje plan i kredyty w ustawieniach (ADR-0054).
- Instrukcja dla użytkownika (`docs/instalacja-uzytkownik.md`) i PRD opisują ten przebieg.

## Konsekwencje
- Nowe teksty: `IDS_NEXUS_WELCOME_ACCOUNT_NOTE` i `IDS_NEXUS_WELCOME_CREATE_ACCOUNT` (pl i en), pliki generowane
  `generate-strings.py`.
- Android: ekrany logowania (`NexusSignInActivity`) nie mają wejścia do rejestracji; tekst „Zaloguj się na konto Nexus”
  zostaje, a rejestracja przez Home w przeglądarce telefonu czeka na budowę Androida (B-10).
- Strona `zaloz-konto` i wybór planu są w repozytorium Nexus Home (W6); jej adres jest stałym elementem kontraktu przeglądarki.
