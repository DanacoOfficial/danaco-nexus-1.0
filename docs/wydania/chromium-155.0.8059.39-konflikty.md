# Przejście z Chromium 154.0.8037.57 na 155.0.8059.39

Raport `scripts/update-chromium.py conflicts 155.0.8059.39` z 2026-10-11.

## Łatki

| Łatka | Wynik | Uwagi |
|---|---|---|
| `010-build-hooks.patch` | CONFLICT | error: patch failed: chrome/test/BUILD.gn:1884 |
| `020-url-scheme.patch` | ok | 4 file(s) |
| `030-services.patch` | ok | 3 file(s) |
| `040-side-panel.patch` | CONFLICT | error: patch failed: chrome/browser/ui/browser_actions.cc:55 |
| `045-pages.patch` | CONFLICT | error: patch failed: chrome/browser/search/search.cc:175 |
| `050-color-mixers.patch` | ok | 3 file(s) |
| `060-privacy-defaults.patch` | ok | 5 file(s) |
| `070-sync-prefs.patch` | ok | 1 file(s) |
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
| `180-updater-registration.patch` | ok | 2 file(s) |
| `190-omnibox-ask.patch` | ok | 4 file(s) |
| `200-android-account.patch` | ok | 3 file(s) |
| `210-mac-bundle.patch` | ok | 3 file(s) |

## Nadpisania (`overrides/`), których plik zmienił się w Chromium

Brak zmian.

Obrazy (ikony, grafiki) nie są porównywane. Łatka z wynikiem CONFLICT lub MISSING wymaga
ręcznego przeniesienia; po jej poprawie `scripts/export-patches.sh --check` w drzewie z nową
wersją sprawdza, że każdy zmieniony plik należy do obszaru z `patches/areas.txt`.
