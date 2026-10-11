---
status: superseded by ADR-0041 and ADR-0043 (2026-10-11)
date: 2026-09-30
decision-makers: Nexus One Engineering
---

# ADR-0024. Nexus Cloud: szyfrowanie segmentowe obiektów, tus na S3 multipart, skanowanie ClamAV

## Kontekst i problem

Nexus Cloud przechowuje pliki użytkowników w magazynie zgodnym z S3. Wymagania: upload
wieloczęściowy i wznawialny, pobieranie zakresów (wideo, wznawianie pobrań), szyfrowanie at rest
niezależne od dostawcy magazynu, skanowanie antywirusowe, limity planu.

## Decyzje

### Szyfrowanie: segmenty 64 KiB, AES-256-GCM, klucz konta

| Kryterium | SSE-S3/SSE-KMS dostawcy | SSE-C | Szyfrowanie całego obiektu po stronie usługi | **Segmenty AES-GCM po stronie usługi** |
|---|---|---|---|---|
| Niezależne od dostawcy S3 i od MinIO/RustFS | nie | częściowo (MinIO wymaga TLS) | tak | tak |
| Odczyt zakresu bez pobierania całości | tak | tak | nie | tak (tylko dotknięte segmenty) |
| Upload przyrostowy (tus) | tak | tak | nie | tak |
| Wyciek bucketa ujawnia treść | zależy od KMS | nie | nie | nie |
| Usunięcie konta = crypto-shredding | nie | nie | tak | tak |

Każdy obiekt: losowy 8-bajtowy prefiks nonce; segment `i` szyfrowany AES-256-GCM z nonce
`prefiks || i` i danymi dodatkowymi `klucz_obiektu | i | czy_ostatni` (konstrukcja STREAM —
zamiana kolejności, przeniesienie między obiektami i obcięcie są wykrywane). Klucz danych (DEK)
jest osobny dla konta i przechowywany wyłącznie zawinięty KEK (`cloud.account_keys`, ADR-0015).
Bucket dodatkowo używa szyfrowania dostawcy (Terraform/Helm).

### Upload: tus 1.0 na S3 multipart

tus (Core, Creation, Termination, Expiration) daje wznawianie w każdym kliencie
(`tus-js-client`, przeglądarka). Bajty są pieczętowane pełnymi segmentami i wysyłane jako część
multipart, gdy uzbiera się ≥ 5 MiB (minimum S3); reszta między żądaniami leży w bazie,
zaszyfrowana kluczem konta. Długość z `Upload-Length` jest rezerwowana w limicie planu przy
tworzeniu uploadu, więc równoległe uploady nie przekroczą limitu.

### Skanowanie: ClamAV INSTREAM po zakończeniu uploadu

Wersja pliku ma stan `pending` → `clean` / `infected` / `unscanned` (plik większy niż przyjmuje
skaner). Pobranie `pending` → 409, `infected` → 403; `unscanned` jest dostępny (z oznaczeniem
w interfejsie). Skan uruchamia się po uploadzie; wersje pozostawione w `pending` po restarcie
repliki zbiera okresowe przeszukanie. Przy skanie liczony jest SHA-256 treści.

### Magazyn lokalny: MinIO z archiwalnego obrazu

Obrazy `minio/minio` nie są już publikowane (Docker Hub: „repository does not exist”, quay.io:
401 — weryfikacja 30.09.2026). Lokalnie i w testach działa MinIO z ostatniego archiwalnego obrazu
Bitnami `bitnamilegacy/minio:2025.7.23`. Obraz nie dostaje poprawek, dlatego produkcja używa
MinIO budowanego z kodu źródłowego w pipeline `nexus-infra`, Ceph RGW albo S3 dostawcy chmury —
kod korzysta wyłącznie z AWS SDK v3 i standardowego API S3, więc zmiana nie wymaga zmian w usłudze.

## Konsekwencje

- Dobre: treść jest nieczytelna bez KEK i klucza konta; zakresy i wznawianie działają.
- Dobre: usunięcie konta kasuje obiekty i zawinięty klucz — kopie zapasowe bucketa stają się
  nieczytelne.
- Złe: deduplikacja między kontami jest niemożliwa (inne klucze); narzut 16 B na każde 64 KiB.
- Złe: skan wymaga odszyfrowania w usłudze (ClamAV nie widzi szyfrogramu) — odbywa się w pamięci
  procesu, bez zapisu jawnej treści na dysk.
