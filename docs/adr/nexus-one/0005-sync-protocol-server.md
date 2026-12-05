<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0005-sync-protocol-server.md -->
<!-- Responsibility:   Documents 0005-sync-protocol-server.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Serwer protokołu Chromium Sync z szyfrowaniem end-to-end

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Serwer protokołu Chromium Sync z szyfrowaniem end-to-end |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29) |
| **Odbiorcy** | deweloper · administrator usług |
| **Przeznaczenie** | Ustala, że synchronizację przeglądarki obsługuje serwer protokołu Chromium Sync, a dane wrażliwe są szyfrowane po stronie klienta. |
| **Zakres** | wybór protokołu, obsługiwane komendy, zasady szyfrowania, ryzyko zależności od protokołu upstreamu |
| **Poza zakresem** | umiejscowienie serwera w kodzie — [Serwer Sync jako moduł konta](0012-sync-module-placement.md); szyfrowanie hasłem synchronizacji — [Szyfrowanie end-to-end w Nexus Sync](0021-sync-end-to-end-passphrase.md); kolekcje i przestrzenie robocze — [Synchronizacja kolekcji przez preferencje](0027-collections-sync-via-preferences.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Serwer Sync jako moduł konta](0012-sync-module-placement.md) · [Szyfrowanie end-to-end w Nexus Sync](0021-sync-end-to-end-passphrase.md) · [Uwierzytelnianie przeglądarki](0019-browser-authentication.md) · [Synchronizacja kolekcji przez preferencje](0027-collections-sync-via-preferences.md) · [Nexus Sync](../../architecture/nexus-one/sync.md) |
| **Źródła normatywne** | `sync/apps/api/src/sync/` · `sync/apps/api/proto/chromium/` · `sync/docs/sync.md` |
| **Zasada nadrzędna** | Serwer nie zna kluczy szyfrowania danych wrażliwych i odrzuca ich zapis w postaci jawnej. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Rozważane warianty](#2-rozważane-warianty)
3. [Decyzja](#3-decyzja)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst i problem

Przeglądarka ma synchronizować zakładki, hasła, historię, ustawienia, kolekcje, przestrzenie robocze, otwarte
karty, rozszerzenia i profile. Chromium ma dojrzały silnik synchronizacji (`components/sync`) mówiący protokołem
`ClientToServerMessage` i `ClientToServerResponse` (protobuf, `components/sync/protocol/sync.proto`) z serwerem
Google. Trzeba wybrać, czy implementować serwer tego protokołu, czy własny mechanizm.

---

## 2. Rozważane warianty

| Wariant | Nakład po stronie przeglądarki | Obsługa haseł | Konflikty i tryb offline | Ryzyko zmian upstreamu |
|---|---|---|---|---|
| Serwer protokołu Chromium Sync (`COMMIT`, `GET_UPDATES`, `CLEAR_SERVER_DATA`) z przekierowaniem klienta przez wbudowaną konfigurację Gaia | mały (przekierowanie adresu, logowanie) | natywna, szyfrowanie end-to-end | natywne | średnie, kontrolowane testem kontraktowym |
| Własny protokół REST i własny silnik w przeglądarce | bardzo duży | do napisania | do napisania | brak |
| Rozszerzenie synchronizujące przez interfejsy `chrome.*` | średni | brak dostępu do haseł | ograniczone | niskie |

---

## 3. Decyzja

Wybrano serwer protokołu Chromium Sync. Serwer ([Serwer Sync jako moduł konta](0012-sync-module-placement.md))
implementuje:

- `GET_UPDATES` ze znacznikiem postępu na typ danych (wersje monotoniczne na konto),
- `COMMIT` z optymistyczną kontrolą wersji elementu: konflikt kończy się odpowiedzią `CONFLICT`, a klient rozwiązuje go
  regułami `ClientTagBasedDataTypeProcessor`,
- `CLEAR_SERVER_DATA` i `birthday` konta (zmiana po wyczyszczeniu),
- dane własne Nexus (kolekcje i przestrzenie robocze) jako preferencje Chromium
  ([Synchronizacja kolekcji przez preferencje](0027-collections-sync-via-preferences.md)); pierwotnie przewidziane
  własne typy opisano w [Własne typy synchronizacji](0013-custom-sync-types.md) i zastąpiono.

Szyfrowanie: Chromium obsługuje hasło synchronizacji (klucz wyprowadzany po stronie klienta, `nigori`), a dane
szyfrowane trafiają do pola `encrypted` w `EntitySpecifics`. Serwer przyjmuje typy wrażliwe (hasła, sieci Wi-Fi,
portfel, dane kontaktowe) wyłącznie jako szyfrogram przy ustawionym haśle synchronizacji i odrzuca ich zapis
w postaci jawnej; test integracyjny Sync sprawdza w bazie, że jawna treść haseł nie występuje.

---

## 4. Konsekwencje

- Przeglądarka używa przetestowanego silnika Chromium (konflikty, kolejki, ponawianie, tryb offline).
- Serwer nie zna kluczy, więc naruszenie bazy nie ujawnia haseł.
- Zależność od wewnętrznego protokołu Google: przy każdej wersji Chromium przegląd porównuje `sync.proto`
  z kopią w `sync/apps/api/proto/chromium/` (plik `REVISION` wskazuje wersję kopii).

---

*Koniec dokumentu. Serwer protokołu Chromium Sync z szyfrowaniem end-to-end — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
