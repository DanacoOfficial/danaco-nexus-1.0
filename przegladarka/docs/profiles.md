# Profile Nexus One

Decyzja: ADR-0028. Kod: `browser/profiles/`.

## Rodzaje

| Rodzaj | Pref `nexus.profile.kind` | Zachowanie |
|---|---|---|
| Prywatny | `personal` (domyślny) | bez ograniczeń |
| Biznesowy | `business` | polityki Chromium (platformowe, chmurowe), logowanie SSO przez Nexus Account |
| Rodzinny | `family` | filtr treści z zasad Chromium dostarczanych przez Nexusa (ADR-0059) |

Pref rodzaju nie synchronizuje się przez Sync: rodzaj profilu i zasady przychodzą na każde urządzenie z Nexusa
(`GET /api/nexus-one/zasady-profilu`).

## Filtr profilu rodzinnego

Przeglądarka nie ma własnego filtra stron dziecka. Filtr to wyłącznie zasady Chromium `URLBlocklist` i `URLAllowlist`,
które Nexus składa z ustawień rodzica, a `ProfilePolicyProvider` stosuje jako zasady obowiązkowe profilu (ADR-0059).

- Tryb blokady: `URLBlocklist` ze wskazanych stron. Tryb „tylko wskazane strony”: `URLBlocklist: ["*"]` i `URLAllowlist`
  ze wskazanych stron oraz ze stron Nexus One (`chrome://nexus-newtab`, `chrome://nexus-settings`,
  `chrome://nexus-welcome`), żeby nowa karta i ustawienia działały.
- Wpis obejmuje host i jego subdomeny. Hosty z polskimi znakami Nexus zapisuje w postaci punycode.
- Zablokowana nawigacja kończy się stroną błędu `ERR_BLOCKED_BY_ADMINISTRATOR`.
- Prefy `nexus.family.*`, `FamilyNavigationThrottle` i dostarczanie filtra przez Sync zostały usunięte; starych danych
  rodzin w bazie Sync nikt nie czyta.

## Polityki profilu biznesowego

Linux: `/etc/nexus-one/policies/managed/*.json` i `/etc/nexus-one/policies/recommended/*.json`
(łatka `090-profiles.patch`, osobny katalog niż Chromium). Hosty natywne rozszerzeń:
`/etc/nexus-one/native-messaging-hosts`. Windows: rejestr `HKLM\Software\Policies\Danaco\NexusOne` (ADR-0075); macOS: profil
konfiguracyjny z domeną `app.nexus-one.NexusOne`. Godziny dostępu dziecka (`access_windows`, ADR-0060) to osobne pole odpowiedzi `zasady-profilu`, nie zasada Chromium; poza oknem nawigacje kończą się stroną `nexus://access-blocked`. Szablony ADMX/ADML, `.reg`, `.mobileconfig` i JSON generuje
`scripts/generate-policy-templates.py` z katalogu zasad Nexusa; wdrożenie opisuje `wdrozenie-firmowe.md`.

## Zasady z konta Nexus (ADR-0048, ADR-0059)

Zalogowany członek organizacji albo dziecko w rodzinie dostaje z `GET /api/nexus-one/zasady-profilu` rodzaj profilu
(`business`, `family`) i zasady Chromium, które `ProfilePolicyProvider` stosuje jako zasady obowiązkowe użytkownika.
Dla dziecka filtr stron to `URLBlocklist`/`URLAllowlist` Chromium (jedyna ścieżka, ADR-0059). Zasady odświeżają się przy starcie, po logowaniu i co 3 godziny.
