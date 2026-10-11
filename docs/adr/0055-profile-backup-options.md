# ADR-0055: Kopia profilu: stan i warianty

- Status: proponowana (pytanie P-K3 do właściciela); do decyzji kod zostaje bez zmian
- Data: 2026-10-11

## Kontekst
PRD CL-05 żąda kopii zapasowych danych profilu „szyfrowanych kluczem klienta”, CL-09 „backupu profilu” (NO-030).
Dziś (ADR-0032) przycisk „Kopia zapasowa profilu” w panelu Cloud zapisuje jeden plik `nexus-one-backup-<data>.json`
(`format: nexus-one-profile-backup`, `version: 1`) z kolekcjami, obszarami roboczymi, odmianą motywu i rodzajem
profilu (`webui/src/pages/cloud/cloud-app.ts`, `backupProfile`). Plik jest jawnym tekstem w Cloud konta (Cloud
szyfruje magazyn kluczem serwera, CL-08), nie ma funkcji przywracania. Zakładki, hasła, karty i ustawienia przenosi
Sync; kolekcje i obszary robocze też są synchronizowane z kontem (ADR-0013, ADR-0027).

## Warianty
| Wariant | Zakres | Praca | Skutek |
|---|---|---|---|
| A. Przywracanie | do istniejącego pliku dodać import: kolekcje przez dotychczasowe żądania mostu, obszary robocze przez nowe `importWorkspace`; wybór pliku z Cloud | mała–średnia (WebUI, jedno żądanie mostu, testy) | kopia daje się odtworzyć; nadal jawny tekst |
| B. Rezygnacja z ręcznej kopii | usunąć przycisk; CL-05 i CL-09 (backup) wypadają z PRD, bo Sync przenosi te same dane | mała (usunięcie, PRD) | brak ochrony przed usunięciem danych w Sync (np. skasowane kolekcje znikają na wszystkich urządzeniach) |
| C. Kopia szyfrowana | WebCrypto: klucz z hasła (PBKDF2 lub Argon2 w WASM) + AES-GCM, nagłówek z solą i wersją, przywracanie, zakres jak A | średnia–duża; zarządzanie hasłem i jego utratą | spełnia CL-05; to praca z fali bezpieczeństwa |

Haseł, zakładek i rozszerzeń nie da się wyciągnąć z WebUI (interfejs mostu ich nie ma); wariant z pełną kopią
profilu wymagałby nowych punktów mostu po stronie C++ albo spakowania katalogu profilu, czego ten ADR nie obejmuje.

## Rekomendacja
A teraz, C w fali bezpieczeństwa (szyfrowanie dokłada się do gotowego formatu przez podniesienie `version`), B tylko
jeśli właściciel uzna, że Sync wystarcza. Żaden wariant nie jest wykonany: brak decyzji.

## Pytanie P-K3
Który wariant: A (przywracanie), B (rezygnacja) czy C (szyfrowanie) po A?
