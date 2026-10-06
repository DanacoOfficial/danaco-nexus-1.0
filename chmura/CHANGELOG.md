# Changelog

Wpisy generuje release-please z historii commitów w konwencji Conventional Commits.

## 1.0.0 (niewydane)

### Features

- Pliki i foldery, wersje z limitem planu, kosz z przywracaniem poddrzew i okresem przechowywania.
- Upload tus 1.0 (Creation, Termination, Expiration) na S3 multipart; limity planu z rezerwacją.
- Szyfrowanie segmentowe AES-256-GCM kluczem konta zawiniętym KEK; pobieranie zakresów (Range).
- Skanowanie ClamAV (INSTREAM) z blokadą pobrań zainfekowanych i oczekujących plików; SHA-256.
- Udostępnianie linkiem: uprawnienia view/download, hasło, wygaśnięcie, foldery.
- Kopie profilu przeglądarki (5 ostatnich na urządzenie i profil), awatary Nexus Account,
  usuwanie danych konta i inwentarz do eksportu RODO.
