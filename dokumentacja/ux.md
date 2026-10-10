# UX Nexus Mail

## Zasady

1. **Szybkość odczuwalna** — lista wirtualizowana, replika IndexedDB (otwarcie skrzynki bez czekania na
   sieć), optymistyczne akcje z kolejką offline i komunikatem o konflikcie.
2. **Bezpieczeństwo bez tarcia** — obrazy zdalne dopiero na żądanie (przez proxy), ostrzeżenia przy
   podszywaniu się (DMARC), passkeys jako pierwsza metoda MFA, akcje asystenta zawsze do potwierdzenia.
3. **Jedna marka, cztery motywy** — Light, Dark, AMOLED, Midnight z tokenów W3C; kontrast WCAG 2.2 AA
   sprawdzany automatycznie; ruch tylko `transform`/`opacity`, z `prefers-reduced-motion`.
4. **Klawiatura na równi z myszą** — skróty w stylu Gmaila/Outlooka, pomoc pod „?”, widoczny fokus.
5. **Język polski jako pierwszy**, teksty krótkie i w formie działań („Wyślij”, „Cofnij”).

## Kluczowe ścieżki

| Ścieżka | Kroki | Test |
|---|---|---|
| Rejestracja → pierwsza wiadomość | Account Center: dane, CAPTCHA, weryfikacja e-mail → wybór adresu (dostępność na żywo) → SSO do webmaila → wysyłka | E2E F6 |
| Codzienna praca z pocztą | lista wątków → czytnik → odpowiedź z cofnięciem (HOLDUNTIL) → archiwizacja; wyszukiwanie z operatorami (`from:`, `has:attachment`, `newer_than:`) | E2E F7 (7 scenariuszy) |
| Reguły | edytor warunków i akcji → skrypt Sieve na serwerze (RFC 9661) | E2E Sieve |
| Kalendarz i zaproszenia | tydzień → wydarzenie z uczestnikami → gość: „Przyjmij/Odrzuć” → odpowiedź u organizatora | E2E F8 |
| Asystent | „Copilot” w czytniku → streszczenie / szkic / wydarzenie → akcja po potwierdzeniu | E2E F12 (z próbą prompt injection) |
| Administracja | portal → organizacja → domeny, użytkownicy, role, audyt; odmowy widoczne w audycie | E2E F13 |
| Mobile | logowanie PKCE → skrzynka → czytnik → wysyłka | Maestro na emulatorze |
| Bezpieczeństwo konta | Account Center → „Bezpieczeństwo”: aplikacja uwierzytelniająca, kody zapasowe, wylogowanie urządzeń | E2E F16 (`final.spec.ts`) |
| Inny program pocztowy | webmail → „Hasła aplikacji” → hasło pokazane raz → IMAP/SMTP w programie | E2E `app-passwords.spec.ts` |

## Układ webmaila

Nagłówek (przełącznik kont, wyszukiwanie, motyw) · lewa kolumna (foldery, moduły: Poczta, Kalendarz,
Zadania, Kontakty, Notatki) · lista · czytnik lub redaktor · panel asystenta (wysuwany). Na wąskim
ekranie kolumny stają się kolejnymi widokami z nawigacją wstecz.

## Stany i komunikaty

Każdy widok ma stany: ładowanie (szkielet), pusty (co zrobić dalej), błąd (co się stało i jak ponowić),
offline (akcje w kolejce, licznik). Błędy API pokazują tytuł z RFC 9457, nigdy treści technicznych.

## Dostępność

Role ARIA list i czytnika, ogłaszanie nowych wiadomości w regionie `aria-live` o niskim priorytecie,
docelowe pola dotyku ≥ 44 px w mobile, obsługa powiększenia tekstu do 200% bez przewijania w poziomie.
