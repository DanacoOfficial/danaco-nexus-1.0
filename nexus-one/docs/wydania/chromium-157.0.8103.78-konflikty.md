# Przejście z Chromium 156.0.8078.25 na 157.0.8103.78

Raport `scripts/update-chromium.py conflicts 157.0.8103.78` z 2026-11-15.

## Łatki

| Łatka | Wynik | Uwagi |
|---|---|---|
| `010-build-hooks.patch` | CONFLICT | error: patch failed: chrome/browser/ui/BUILD.gn:2641 |
| `020-url-scheme.patch` | ok | 4 file(s) |
| `030-services.patch` | ok | 3 file(s) |
| `040-side-panel.patch` | CONFLICT | error: patch failed: chrome/app/chrome_command_ids.h:293 |
| `045-pages.patch` | ok | 4 file(s) |
| `050-color-mixers.patch` | ok | 3 file(s) |
| `060-privacy-defaults.patch` | ok | 5 file(s) |
| `070-sync-prefs.patch` | ok | 1 file(s) |
| `080-updater.patch` | ok | 5 file(s) |
| `090-profiles.patch` | CONFLICT | warning: components/policy/tools/generate_policy_source.py has type 100644, expected 100755 |
| `100-pinned-nexus-actions.patch` | ok | 1 file(s) |
| `110-no-api-keys-infobar.patch` | ok | 1 file(s) |
| `120-windows-install-identity.patch` | ok | 1 file(s) |
| `130-first-run.patch` | ok | 1 file(s) |
| `140-module-rail.patch` | ok | 4 file(s) |
| `150-protection-page-action.patch` | ok | 4 file(s) |
| `160-profile-policy.patch` | ok | 2 file(s) |
| `170-nexus-keyword.patch` | ok | 3 file(s) |
| `180-updater-registration.patch` | ok | 3 file(s) |
| `190-omnibox-ask.patch` | CONFLICT | error: patch failed: components/omnibox/browser/featured_search_provider.cc:71 |
| `200-android-account.patch` | CONFLICT | error: patch failed: chrome/android/BUILD.gn:1033 |
| `210-mac-bundle.patch` | ok | 3 file(s) |

## Nadpisania (`overrides/`), których plik zmienił się w Chromium

Brak zmian.

## Android: AccountManagerDelegate

| Element | Stan |
|---|---|
| `kMigrateAccountManagerDelegate` (przypięta 156.0.8078.25) | base::FEATURE_DISABLED_BY_DEFAULT |
| `kMigrateAccountManagerDelegate` (nowa 157.0.8103.78) | base::FEATURE_DISABLED_BY_DEFAULT |
| `AccountManagerDelegate.java` | bez zmian |

Zmiana domyślnej wartości funkcji albo kształtu interfejsu wymaga poprawki `NexusAccountManagerDelegate`
(`docs/android-plan.md`, sekcja „Ryzyka”).

Obrazy (ikony, grafiki) nie są porównywane. Łatka z wynikiem CONFLICT lub MISSING wymaga
ręcznego przeniesienia; po jej poprawie `scripts/export-patches.sh --check` w drzewie z nową
wersją sprawdza, że każdy zmieniony plik należy do obszaru z `patches/areas.txt`.
