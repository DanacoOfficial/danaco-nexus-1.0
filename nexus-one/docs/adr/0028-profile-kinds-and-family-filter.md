# ADR-0028: Rodzaje profili i filtr treści profilu rodzinnego

- Status: zaakceptowana; w części o panelu rodzica patrz ADR-0033 (klient panelu usunięty w ADR-0051). Filtr treści
  z prefów i `NavigationThrottle` zastąpiły zasady Chromium z Nexusa (ADR-0059), który dostarcza też zasady profili
  firmowych i rodzinnych z konta Nexus (ADR-0048)
- Data: 2026-09-30
- Powiązane: ADR-0019 (Nexus Account jako Gaia), ADR-0027 (synchronizacja prefów)

## Kontekst

PRD wymaga profili prywatnych, biznesowych (polityki, SSO) i rodzinnych (ochrona rodzicielska,
filtrowanie). Chromium ma nadzór rodzicielski (`supervised_user`) zależny od Family Link i usług Google
(klasyfikacja treści, zatwierdzanie przez rodzica) — w przeglądarce bez usług Google nie działa.

## Rozważone opcje

1. **`supervised_user` upstream** — wymaga serwerów Google (KidsManagement, SafeSearch API).
2. **Polityki `URLBlocklist`/`URLAllowlist`** — zarządzane per maszyna, nie per profil konta rodzica.
3. **Własny rodzaj profilu + `NavigationThrottle`** — pref `nexus.profile.kind`
   (`personal|business|family`), listy hostów ustawiane przez rodzica, sprawdzanie przy starcie
   żądania i każdym przekierowaniu.

## Decyzja

Opcja 3 dla profilu rodzinnego: `nexus/browser/profiles/profile_kind.{h,cc}` (filtr, normalizacja
hostów), `family_navigation_throttle.{h,cc}` (błąd `ERR_BLOCKED_BY_ADMINISTRATOR`), rejestracja w
`ChromeContentBrowserClient::CreateThrottlesForNavigation` (łatka `090-profiles.patch`). Tryby:
`blocklist` (wszystko poza listą) i `allowlist` (tylko lista); reguła obejmuje host i subdomeny.
Strony wewnętrzne nie są filtrowane.

Profil biznesowy korzysta ze stosu polityk Chromium (polityki platformowe i chmurowe) oraz SSO
Nexus Account (ADR-0019); rodzaj profilu jest tylko znacznikiem dla UI i raportowania.

## Konsekwencje

- Rodzic ustawia listy w Nexus Account; do profilu trafiają przez synchronizację prefów.
- Filtr działa na poziomie hostów; klasyfikacja treści (kategorie stron) nie jest częścią tej decyzji.
- Blokada zmiany rodzaju profilu przez dziecko: domknięta w ADR-0031 (strona może zmienić rodzaj tylko
  profilu osobistego) i ADR-0033 (serwer Sync odrzuca zmiany zarządzanych prefów i odtwarza je po
  wyczyszczeniu danych).
- Profil biznesowy: polityki platformowe z `/etc/nexus-one/policies` (Linux), rejestru i profili MDM
  (Windows/macOS, katalogi z łatki 090) wdraża dział IT organizacji; logowanie przez SSO organizacji
  w Nexus Account (OIDC/SAML po weryfikacji domeny). Chmurowe zarządzanie politykami (odpowiednik
  Chrome Enterprise Core) — poza zakresem 1.0.
