# Przejście z Chromium 154.0.8037.57 na 156.0.8078.25

Raport `scripts/update-chromium.py conflicts 156.0.8078.25` z 2026-10-12.

## Łatki

| Łatka | Wynik | Uwagi |
|---|---|---|
| `010-build-hooks.patch` | CONFLICT | error: patch failed: chrome/browser/ui/BUILD.gn:179 |
| `020-url-scheme.patch` | ok | 4 file(s) |
| `030-services.patch` | ok | 3 file(s) |
| `040-side-panel.patch` | CONFLICT | error: patch failed: chrome/app/chrome_command_ids.h:293 |
| `045-pages.patch` | CONFLICT | error: patch failed: chrome/browser/search/search.cc:175 |
| `050-color-mixers.patch` | CONFLICT | error: patch failed: chrome/browser/ui/color/BUILD.gn:52 |
| `060-privacy-defaults.patch` | ok | 5 file(s) |
| `070-sync-prefs.patch` | CONFLICT | error: patch failed: chrome/browser/sync/prefs/chrome_syncable_prefs_database.cc:449 |
| `080-updater.patch` | ok | 5 file(s) |
| `090-profiles.patch` | ok | 3 file(s) |
| `100-pinned-nexus-actions.patch` | ok | 1 file(s) |
| `110-no-api-keys-infobar.patch` | ok | 1 file(s) |
| `120-windows-install-identity.patch` | ok | 1 file(s) |
| `130-first-run.patch` | ok | 1 file(s) |
| `140-module-rail.patch` | CONFLICT | error: patch failed: chrome/browser/ui/views/frame/browser_view.cc:1139 |
| `150-protection-page-action.patch` | ok | 4 file(s) |
| `160-profile-policy.patch` | ok | 2 file(s) |
| `170-nexus-keyword.patch` | ok | 3 file(s) |
| `180-updater-registration.patch` | ok | 3 file(s) |
| `190-omnibox-ask.patch` | ok | 4 file(s) |
| `200-android-account.patch` | ok | 3 file(s) |
| `210-mac-bundle.patch` | ok | 3 file(s) |

## Nadpisania (`overrides/`), których plik zmienił się w Chromium

Brak zmian.

## Android: AccountManagerDelegate

| Element | Stan |
|---|---|
| `kMigrateAccountManagerDelegate` (przypięta 154.0.8037.57) | base::FEATURE_DISABLED_BY_DEFAULT |
| `kMigrateAccountManagerDelegate` (nowa 156.0.8078.25) | base::FEATURE_DISABLED_BY_DEFAULT |
| `AccountManagerDelegate.java` | bez zmian |

Zmiana domyślnej wartości funkcji albo kształtu interfejsu wymaga poprawki `NexusAccountManagerDelegate`
(`docs/android-plan.md`, sekcja „Ryzyka”).

Obrazy (ikony, grafiki) nie są porównywane. Łatka z wynikiem CONFLICT lub MISSING wymaga
ręcznego przeniesienia; po jej poprawie `scripts/export-patches.sh --check` w drzewie z nową
wersją sprawdza, że każdy zmieniony plik należy do obszaru z `patches/areas.txt`.

## Wynik przeniesienia (12.10.2026)

Raport powyżej opisuje łatki sprzed przeniesienia. Sześć łatek z wynikiem CONFLICT (010, 040, 045, 050, 070, 140) przeniesiono
na kontekst 156.0.8078.25 czytaniem plików z `chromium.googlesource.com` (tylko odczyt); wszystkie hunki wszystkich łatek z
`series` dopasowano tekstowo do plików 156 (zero niedopasowań, liczniki hunków i adresy `@@` zgodne). Szczegóły, lista łatek
sprawdzonych czytaniem kontekstu i dryf API: ADR-0073. Budowy Chromium nie wykonano.
