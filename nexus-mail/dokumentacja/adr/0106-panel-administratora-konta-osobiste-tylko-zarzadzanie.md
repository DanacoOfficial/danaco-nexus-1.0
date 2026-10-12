# ADR-0106: Panel administratora — konta osobiste tylko wyszukiwane i zarządzane; skrzynki współdzielone i organizacji zostają

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/apps/admin` (sekcja Użytkownicy, skrzynki współdzielone), `administracja/` (kontrakt `admin-api` — po stronie W1)
- Zastępuje: formularz „Nowa skrzynka dla konta Nexus” z części funkcjonalnej A2 W3 (wyszukiwanie konta po adresie i założenie osobistej skrzynki)
- Wynika z: decyzji właściciela 33 i 34 (12.10.2026)

## Kontekst

Panel miał formularz zakładający skrzynkę w zweryfikowanej domenie organizacji dla konta Nexus znalezionego po adresie e-mail (`GET …/accounts/lookup`, `POST …/users/{id}/mailboxes`).
Skoro osobiste konto powstaje w Nexus Home razem ze skrzynką `@nexus.mail.pl` (decyzje 33, 34), administrator nie zakłada osobistych skrzynek poza rejestracją w Home.

## Decyzja

1. Sekcja Użytkownicy służy do wyszukiwania kont organizacji i zarządzania ich istniejącymi skrzynkami: wstrzymanie i wznowienie wysyłki, blokada prawna (zdjęcie z potwierdzeniem),
   aliasy, usunięcie skrzynki (z potwierdzeniem). Pod listą jest zdanie wyjaśniające, że konto osobiste i jego skrzynka powstają w Nexus Home.
2. Usunięte są: formularz „Nowa skrzynka dla konta Nexus”, metody klienta `lookupAccount` i `createMailbox` oraz ich ścieżki w pośredniku BFF
   (`GET organizations/{org}/accounts/lookup`, `POST organizations/{org}/users/{id}/mailboxes` zwracają 404).
3. Skrzynki współdzielone i skrzynki organizacji zakłada się dalej w osobnej sekcji (ADR-0030); decyzje 33 i 34 dotyczą kont osobistych.

## Konsekwencje

- Kontrakt `admin-api` dla wyszukiwania konta i założenia osobistej skrzynki nie jest już potrzebny panelowi; jego usunięcie lub zachowanie dla innych klientów rozstrzyga W1.
- Test pośrednika sprawdza, że usunięte ścieżki są niedostępne, a pozostałe operacje na skrzynce działają.
