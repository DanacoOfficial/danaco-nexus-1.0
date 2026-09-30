# ADR-0031: Strona powitalna i wybór rodzaju profilu

- Status: zaakceptowana
- Data: 2026-09-30

## Kontekst
F9 wymaga widoku „Start” przy pierwszym uruchomieniu: logowanie kontem Nexus i wybór rodzaju profilu
(ADR-0028). Chromium usunął własne strony powitalne (`chrome://welcome` jest pomijany w
`startup_tab_provider.cc`). Rodzaj profilu steruje filtrem rodzinnym, więc strona WebUI nie może go
zdejmować.

## Decyzja
- Własna strona `chrome://nexus-welcome` (Lit + DS, most ADR-0026): stan logowania i przycisk
  logowania, wybór rodzaju profilu (osobisty / firmowy / rodzinny), przejście do nowej karty.
- Most: `getProfileKind`, `setProfileKind`. Zmiana jest dozwolona tylko, gdy profil jest osobisty;
  profil firmowy i rodzinny odrzuca zmianę kodem `profile_locked` (zmienia je organizacja lub rodzic
  przez Nexus Account).
- Pierwsze uruchomienie: `StartupTabProviderImpl::GetDistributionFirstRunTabs` dodaje
  `chrome://nexus-welcome/`, gdy preferencje instalatora nie wskazują własnych kart (łatka 040).

## Konsekwencje
- Profil rodzinny nie da się „odblokować” z poziomu strony; test jednostkowy mostu i test przeglądarkowy
  `WelcomePageChoosesProfileKind`.
- Testy przeglądarkowe działają z `--no-first-run`, więc otwarcie strony przy pierwszym uruchomieniu
  sprawdza test dymny na czystym katalogu profilu (F14).
