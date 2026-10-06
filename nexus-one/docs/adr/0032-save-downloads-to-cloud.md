# ADR-0032: Zapis pobranych plików do Nexus Cloud

- Status: zaakceptowana
- Data: 2026-09-30

## Kontekst
F6/F8 wymagają zapisu pobrań do Cloud z przeglądarki. Panel Cloud już przesyła pliki protokołem tus
z tokenem konta (ADR-0026). Strona WebUI nie ma dostępu do plików na dysku.

## Decyzja
- Most dostaje `listDownloads` (ukończone pobrania profilu obecne na dysku, najnowsze pierwsze,
  najwyżej 20) i `readDownload(id)` (treść w base64, czytana w puli wątków z `MayBlock`).
- Panel Cloud pokazuje sekcję „Ostatnio pobrane” z przyciskiem „Zapisz w Cloud”; plik trafia do
  otwartego folderu tą samą ścieżką tus co ręczne przesłanie (skan ClamAV, limity, kosz bez zmian).
- Limit 64 MB na plik przekazywany przez most (jedna wiadomość `chrome.send`); większe pliki użytkownik
  przesyła z okna wyboru pliku w panelu — bez limitu, strumieniowo przez tus.
- Pobrania są wskazywane identyfikatorem GUID z `DownloadManager`; strona nie podaje ścieżki, więc nie
  może odczytać dowolnego pliku.

- Kopia zapasowa profilu: przycisk „Kopia zapasowa profilu” w panelu Cloud zapisuje do otwartego
  folderu plik `nexus-one-backup-<data>.json` (`format: nexus-one-profile-backup`, `version: 1`) z
  kolekcjami i notatkami, Workspaces, wariantem motywu i rodzajem profilu. Zakładki, hasła, historia i
  ustawienia przeglądarki są chronione przez Nexus Sync, więc nie są dublowane w kopii.

## Konsekwencje
- Przywracanie z kopii (import pliku do profilu) — F9/F14; format ma pole `version` na potrzeby migracji.
- Zapis automatyczny (każde pobranie do Cloud) — poza zakresem; ewentualnie jako ustawienie w F9.
- Testy: jednostkowy mostu (`ListsAndReadsDownloads`), WebUI (`saves a finished download`).
