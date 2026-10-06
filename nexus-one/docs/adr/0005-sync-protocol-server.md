---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0005. Synchronizacja: serwer protokołu Chromium Sync z szyfrowaniem E2E danych wrażliwych

## Kontekst i problem

Przeglądarka ma synchronizować zakładki, hasła, historię, ustawienia, kolekcje, workspace'y, otwarte karty,
rozszerzenia i profile. Chromium ma dojrzały silnik synchronizacji (`components/sync`) mówiący protokołem
`ClientToServerMessage`/`ClientToServerResponse` (protobuf, `components/sync/protocol/sync.proto`) do serwera
Google. Trzeba wybrać, czy implementować serwer tego protokołu, czy własny mechanizm.

## Rozważane warianty

1. **Serwer protokołu Chromium Sync** (komendy `COMMIT`, `GET_UPDATES`, `CLEAR_SERVER_DATA`) + przekierowanie
   klienta przez wbudowaną konfigurację Gaia (`sync_url`, ADR-0019).
2. **Własny protokół REST + własny silnik po stronie przeglądarki.**
3. **Rozszerzenie przeglądarki synchronizujące przez API `chrome.bookmarks` itp.**

## Decyzja

Wariant 1. Serwer (moduł `sync` w `nexus-account`, ADR-0012) implementuje:
- `GET_UPDATES` z `progress_marker` per typ danych (wersjonowanie monotoniczne per konto),
- `COMMIT` z optymistyczną kontrolą wersji (`version` elementu) — konflikt → `CONFLICT` w `EntryResponse`,
  klient rozwiązuje go natywnymi regułami `ClientTagBasedDataTypeProcessor` (`components/sync/model/client_tag_based_data_type_processor.h`),
- `CLEAR_SERVER_DATA`, `birthday` konta (reset po wyczyszczeniu),
- typy własne Nexus (kolekcje, workspace'y) przenoszone jako `EntitySpecifics` z polem rozszerzenia w łatce
  proto (numery pól z zakresu zarezerwowanego dla forków nie kolidują z upstreamem — ADR-0013).

Szyfrowanie: Chromium obsługuje „custom passphrase” — klucz wyprowadzany po stronie klienta
(scrypt, `components/sync/model/crypto/nigori.cc`), dane `encrypted` w `EntitySpecifics`. Nexus wymusza typy
szyfrowane `PASSWORDS`, `WIFI_CONFIGURATIONS`, `AUTOFILL_WALLET`, a dla kont z ustawionym hasłem synchronizacji —
wszystkie typy. Serwer przechowuje wyłącznie `EntitySpecifics` z polem `encrypted` dla tych typów i odrzuca
commit haseł w postaci jawnej (test bramki F5).

## Konsekwencje

- Dobre: przeglądarka używa przetestowanego silnika Chromium (konflikty, kolejki, ponawianie, offline).
- Dobre: serwer nie zna kluczy — naruszenie bazy nie ujawnia haseł.
- Złe: zależność od wewnętrznego protokołu Google; przy każdej wersji Chromium test kontraktowy porównuje
  `sync.proto` z kopią w `nexus-account` (`proto/chromium/`), zmiany wymagają przeglądu.

## Porównanie

| Kryterium | Protokół Chromium | Własny REST | Rozszerzenie |
|---|---|---|---|
| Nakład po stronie przeglądarki | mały (przekierowanie URL, logowanie) | bardzo duży | średni |
| Obsługa haseł | natywna, E2E | do napisania | brak dostępu do haseł |
| Konflikty/offline | natywne | do napisania | ograniczone |
| Ryzyko zmian upstreamu | średnie (kontrola testem kontraktowym) | brak | niskie |
