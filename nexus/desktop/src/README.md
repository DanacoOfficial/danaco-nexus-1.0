# Kod aplikacji Windows

## Cel

Kod aplikacji Electron: proces główny, okna, panel, potwierdzenia i agent wykonujący polecenia PowerShell.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `deploy/wydania`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `agent/` | agent: połączenie z Nexusem, ścieżki, zasady PowerShell, narzędzia | zespół (git) | tak |
| `preload/` | skrypty preload okien | zespół (git) | tak |
| `ui/` | okna aplikacji (HTML i skrypty) | zespół (git) | tak |
| `aktualizacje.js` | automatyczna aktualizacja z kanału serwera (electron-updater) | zespół (git) | tak |
| `config.js` | ustawienia aplikacji | zespół (git) | tak |
| `confirm.js` | okno potwierdzenia operacji | zespół (git) | tak |
| `logger.js` | dziennik aplikacji | zespół (git) | tak |
| `main.js` | proces główny Electron | zespół (git) | tak |
| `overlay.js` | nakładka nad oknem | zespół (git) | tak |
| `panel.js` | panel boczny | zespół (git) | tak |
| `pobrane.js` | obsługa pobranych plików | zespół (git) | tak |
| `powershell.js` | uruchamianie poleceń PowerShell | zespół (git) | tak |
| `smoke.js` | test dymny uruchomienia aplikacji | zespół (git) | tak |
| `wersja.js` | sprawdzenie wersji minimalnej na serwerze | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
