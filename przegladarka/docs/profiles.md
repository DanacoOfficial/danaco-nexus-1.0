# Profile Nexus One

Decyzja: ADR-0028. Kod: `browser/profiles/`.

## Rodzaje

| Rodzaj | Pref `nexus.profile.kind` | Zachowanie |
|---|---|---|
| Prywatny | `personal` (domyślny) | bez ograniczeń |
| Biznesowy | `business` | polityki Chromium (platformowe, chmurowe), logowanie SSO przez Nexus Account |
| Rodzinny | `family` | filtr treści ustawiany przez rodzica |

Prefy rodzaju i filtra synchronizują się z kontem (typ `PREFERENCES`, identyfikatory 190002–190005).

## Filtr profilu rodzinnego

- `nexus.family.filter_mode`: `blocklist` (wszystko poza `nexus.family.blocked_hosts`) albo `allowlist`
  (tylko `nexus.family.allowed_hosts`).
- Reguła obejmuje host i jego subdomeny; lista zablokowanych ma pierwszeństwo przed dozwolonymi.
- Sprawdzane przy starcie żądania i każdym przekierowaniu (`FamilyNavigationThrottle`); zablokowana
  nawigacja kończy się stroną błędu `ERR_BLOCKED_BY_ADMINISTRATOR`.
- Strony wewnętrzne (`nexus://`) i schematy inne niż http(s) nie są filtrowane.

## Polityki profilu biznesowego

Linux: `/etc/nexus-one/policies/managed/*.json` i `/etc/nexus-one/policies/recommended/*.json`
(łatka `090-profiles.patch`, osobny katalog niż Chromium). Hosty natywne rozszerzeń:
`/etc/nexus-one/native-messaging-hosts`. Windows: rejestr `HKLM\Software\Policies\Chromium`; macOS: profil
konfiguracyjny z domeną `app.nexus-one.NexusOne`. Szablony ADMX/ADML, `.reg`, `.mobileconfig` i JSON generuje
`scripts/generate-policy-templates.py` z katalogu zasad Nexusa; wdrożenie opisuje `wdrozenie-firmowe.md`.

## Zasady z konta Nexus (ADR-0048, ADR-0056)

Zalogowany członek organizacji albo dziecko w rodzinie dostaje z `GET /api/nexus-one/zasady-profilu` rodzaj profilu
(`business`, `family`) i zasady Chromium, które `ProfilePolicyProvider` stosuje jako zasady obowiązkowe użytkownika.
Dla dziecka filtr stron to `URLBlocklist`/`URLAllowlist` Chromium (prefy `nexus.family.*` i `FamilyNavigationThrottle`
zostają jako druga, niezależna ścieżka z Sync). Zasady odświeżają się przy starcie, po logowaniu i co 3 godziny.
