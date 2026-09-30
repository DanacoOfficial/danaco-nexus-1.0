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
`/etc/nexus-one/native-messaging-hosts`. Windows i macOS: rejestr i profile konfiguracyjne — klucze
wynikają z nazwy produktu i są ustalane przy pakowaniu (F12).
