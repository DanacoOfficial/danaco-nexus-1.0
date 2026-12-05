<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/update-server-notes.md -->
<!-- Responsibility:   Documents update-server-notes.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Badanie Chromium: serwer aktualizacji i podpis CUP

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Badanie Chromium: serwer aktualizacji i podpis CUP |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · administrator usług |
| **Przeznaczenie** | Zapisuje ustalenia z kodu klienta aktualizacji Chromium: podpis odpowiedzi CUP, wybór klucza po stronie klienta i wymagania wobec serwera aktualizacji. |
| **Zakres** | zasady podpisu CUP, klucz po stronie klienta, wymagania dla serwera |
| **Poza zakresem** | implementacja serwera — [Serwer aktualizacji Nexus One](../../../../services/nexus-one-update-server/README.md); decyzja — [Serwer aktualizacji](../../../adr/nexus-one/0029-update-server.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Serwer aktualizacji](../../../adr/nexus-one/0029-update-server.md) · [Nexus Updater](../../../adr/nexus-one/0007-updater.md) · [Aktualizator i protokół Omaha](updater.md) · [Serwer aktualizacji Nexus One](../../../../services/nexus-one-update-server/README.md) |
| **Źródła normatywne** | drzewo Chromium 157.0.8103.78 (`docs/updater/cup.md`, `docs/updater/protocol_4.md`, `components/client_update_protocol/cup.cc`, `components/update_client/request_sender.cc`; ścieżki sprawdzone 2026-11-15, opis mechanizmów z badania wersji 154.0.8037.57) |
| **Zasada nadrzędna** | Klucz CUP zależy od serwera: odpowiedzi serwera Nexus podpisuje klucz Nexus, a sklep z rozszerzeniami i komponenty zachowują klucz upstreamu. |

---

## Spis treści

1. [CUP (podpis odpowiedzi)](#1-cup-podpis-odpowiedzi)
2. [Klucz po stronie klienta](#2-klucz-po-stronie-klienta)
3. [Wymagania wobec serwera](#3-wymagania-wobec-serwera)

---

## 1. CUP (podpis odpowiedzi)

- Klient dopisuje do adresu `cup2key=<keyid>:<nonce>&cup2hreq=<sha256(żądanie) szesnastkowo>`; `keyid` dla ECDSA to numer wersji klucza dziesiętnie
  (dla ML-DSA-44: `ML-DSA-44-<wersja>`), a nonce to base64url bez dopełnienia.
- Serwer liczy `hreq = SHA256(treść żądania)` i podpisuje `inner = SHA256(hreq || SHA256(treść odpowiedzi) || "<keyid>:<nonce>")` schematem ECDSA-SHA256
  (podpis nad `inner` z ponownym SHA-256), kluczem P-256.
- Odpowiedź zawiera nagłówek `X-Cup-Server-Proof: <podpis DER szesnastkowo>:<hreq szesnastkowo>` oraz `ETag: W/"<...>"`.
- Klient odrzuca odpowiedź, gdy `hreq` różni się od jego skrótu albo podpis nie weryfikuje się kluczem publicznym (SubjectPublicKeyInfo) wkompilowanym w klienta dla danej wersji.
- Podpis ECDSA ma od 8 do 72 bajtów (DER).

---

## 2. Klucz po stronie klienta

`components/update_client/request_sender.cc` zawiera `kEcdsaKeyVersion = 16` i `kEcdsaPublicKey` (SPKI P-256) oraz `kMldsa44KeyVersion` i `kMldsa44PublicKey` (funkcja
`kPqcCupSigning`); to klucze Google. Ten sam `request_sender` obsługuje też aktualizacje rozszerzeń ze sklepu Chrome Web Store i komponentów podpisywane kluczem Google,
więc globalna podmiana zepsułaby aktualizacje sklepu. Klucz musi zależeć od serwera: łatka `080-updater.patch` wybiera parę wersja i klucz według hosta adresu
(`nexus_update_check_url` używa klucza Nexus, pozostałe serwery klucza upstreamu). Dla `//chrome/updater` łatka podmienia klucz na klucz Nexus albo wyłącza wariant
ML-DSA, dopóki serwer nie podpisuje ML-DSA-44. Klucz prywatny jest sekretem serwera aktualizacji: produkcyjny leży w katalogu sekretów serwera, a deweloperski jest
generowany lokalnie i nigdy nie trafia do repozytorium.

---

## 3. Wymagania wobec serwera

| Punkt | Rola |
|---|---|
| `/service/update2/json` | Omaha 4 (JSON), kanały przez `ap`, wycofanie, pakiety różnicowe |
| `/cr/report` | raporty awarii aktualizatora (`crash_upload_url`) |
| `/log/` | dzienniki zdarzeń aktualizatora (`updater_event_logging_url`) |
| Klucze CUP | wszystkie historyczne wersje po stronie serwera, a klient zna jedną (najnowszą) |

---

*Koniec dokumentu. Badanie Chromium: serwer aktualizacji i podpis CUP — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
