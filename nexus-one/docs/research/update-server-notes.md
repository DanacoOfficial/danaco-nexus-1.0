# Serwer aktualizacji — ustalenia z kodu klienta (przypięta wersja Chromium)

Źródła: `docs/updater/cup.md`, `docs/updater/protocol_4.md`,
`components/client_update_protocol/cup.cc`.

## CUP (podpis odpowiedzi)

- Klient dopisuje do URL `cup2key=<keyid>:<nonce>&cup2hreq=<sha256(request) hex>`; `keyid` dla ECDSA to
  numer wersji klucza dziesiętnie (dla ML-DSA-44: `ML-DSA-44-<wersja>`), nonce — base64url bez paddingu.
- Serwer liczy `hreq = SHA256(body żądania)` i podpisuje
  `inner = SHA256(hreq || SHA256(body odpowiedzi) || "<keyid>:<nonce>")`
  schematem ECDSA-SHA256 (czyli podpis nad `inner` z ponownym SHA-256), klucz P-256.
- Odpowiedź: nagłówek `X-Cup-Server-Proof: <sig DER hex>:<hreq hex>` (oraz `ETag: W/"<...>"`).
- Klient odrzuca odpowiedź, gdy `hreq` różni się od jego skrótu albo podpis nie weryfikuje się
  kluczem publicznym (SubjectPublicKeyInfo) wkompilowanym w klienta dla danej wersji.
- Podpis ECDSA ma 8–72 bajty (DER).

## Klucz po stronie klienta

`components/update_client/request_sender.cc`: `kEcdsaKeyVersion = 16` + `kEcdsaPublicKey`
(SPKI P-256) oraz `kMldsa44KeyVersion` + `kMldsa44PublicKey` (feature `kPqcCupSigning`). To klucze
Google. Uwaga: ten sam `request_sender` obsługuje też aktualizacje rozszerzeń z Chrome Web Store i
komponentów, które są podpisywane kluczem Google — globalna podmiana zepsułaby aktualizacje CWS
(wymóg MV3+CWS, ADR-0008). Klucz musi więc zależeć od serwera: łatka dodaje w `Configurator`
(albo w `RequestSender`) wybór pary wersja+klucz według hosta URL — `update.nexus-one.app` → klucz
Nexus, pozostałe → klucz upstream. Dla //chrome/updater łatka musi podmienić klucz na klucz Nexus (albo wyłączyć wariant ML-DSA, dopóki serwer nie
podpisuje ML-DSA-44). Klucz prywatny: sekret serwera aktualizacji (produkcja — sekret CI/Vault,
lokalnie — klucz deweloperski generowany skryptem, nigdy w repozytorium).

## Wymagania dla serwera (ADR-0007)

- `/service/update2/json` — Omaha 4 (JSON), kanały przez `ap`, rollback, pakiety różnicowe.
- `/cr/report` — raporty awarii updatera (`crash_upload_url`).
- `/log/` — dzienniki zdarzeń updatera (`updater_event_logging_url`).
- Klucze CUP: wszystkie historyczne wersje po stronie serwera, klient zna jedną (najnowszą).
