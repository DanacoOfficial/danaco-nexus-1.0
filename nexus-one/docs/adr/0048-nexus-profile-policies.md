# ADR-0048: Zasady profilu z konta Nexus jako zasady Chromium

- Status: zaakceptowana
- Data: 2026-10-01

## Kontekst
PRD przewiduje profile osobiste, firmowe (zasady organizacji) i rodzinne (ochrona rodzicielska).
Kontrakt Nexusa (E2) ma `GET /api/nexus-one/zasady-profilu` (zakres `nexus.browser_policy`,
odpowiedź `{kind, organization, policies}` jak `GET /v1/browser/profile-policy` w nexus-account):
`policies` to zasady Chromium o nazwach 1:1 (`URLBlocklist`, `ExtensionInstallForcelist`,
`IncognitoModeAvailability`…), stosowane jako zasady obowiązkowe profilu. Organizacje i rodziny
dochodzą po stronie Nexusa w etapie E5; dziś każde konto dostaje profil zwykły z pustymi zasadami.
Odpowiedź inna niż 200 zostawia poprzednie zasady (punkt nie zwraca 402).

## Decyzja
- Przeglądarka prosi o zakres `nexus.browser_policy` przy logowaniu.
- `nexus::ProfilePolicyProvider` (`//nexus/browser/profiles`) jest dostawcą zasad profilu Chromium:
  zasady obowiązkowe, zakres użytkownika, źródło „chmura” (Chromium pokazuje „Zarządzane przez
  organizację”). Zajmuje miejsce zasad chmurowych Google (`UserCloudPolicyManager`), które wymagają
  konta Google — łatka 160 w `ProfileImpl` (poza Androidem i ChromeOS; profil z tokenem rejestracji
  Chrome Enterprise zostaje przy Google).
- Ostatnia odpowiedź leży w katalogu profilu (`Nexus Profile Policy.json`): zasady działają od
  pierwszej nawigacji przy następnym starcie, także bez sieci.
- `NexusAccountService` pobiera zasady po zalogowaniu, przy starcie i co 3 godziny. Tylko
  odpowiedź „zarządzana” (rodzaj inny niż osobisty, organizacja albo niepuste zasady) ustawia
  `nexus.profile.kind` i `nexus.profile.organization`; dzisiejsza odpowiedź „osobisty, bez zasad”
  nie nadpisuje rodzaju zsynchronizowanego z panelu rodzica (ADR-0033). Rodzaj ustawiony przez
  zasady wraca do osobistego, gdy organizacja lub rodzic zwolni profil. Ustawienia Nexus
  pokazują „Zarządzany przez: <organizacja>”.
- Wylogowanie nie zdejmuje zasad (dziecko ani pracownik nie wyłączy ich wylogowaniem); zmienia je
  dopiero odpowiedź Nexusa dla kolejnego konta.

## Konsekwencje
- Zasady organizacji i rodzica działają w przeglądarce bez własnego serwera zasad (DM Server).
- Sprawdzenie zasad innych niż puste na żywo — po etapie E5 Nexusa (BLOCKERS B-11).
