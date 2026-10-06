# ADR-0029: Serwer aktualizacji — Omaha 4 z CUP, lekka usługa Node

- Status: zaakceptowana
- Data: 2026-09-30
- Powiązane: ADR-0007 (Nexus Updater), ADR-0006 (backend NestJS), BLOCKERS B-04

## Kontekst

`//chrome/updater` wymaga serwera Omaha 4 (JSON) z podpisem CUP odpowiedzi. Ten sam kod klienta
(`components/update_client`) sprawdza aktualizacje rozszerzeń z Chrome Web Store podpisane kluczem
Google, więc klucz nie może zostać podmieniony globalnie.

## Decyzja

1. `infrastruktura/update-server`: usługa na `node:http` + zod (bez NestJS) — trzy trasy, brak bazy,
   katalog wydań jako plik JSON (przeładowanie `SIGHUP`). NestJS (ADR-0006) zostaje dla usług z
   kontami, bazą i OpenAPI; tu jego koszt nie daje korzyści.
2. CUP: ECDSA P-256, podpis `SHA256(SHA256(req) | SHA256(resp) | cup2key)` jak w
   `components/client_update_protocol/cup.cc`; serwer trzyma wszystkie wersje kluczy (`CUP_KEYS`).
3. Klient: łatka `request_sender.cc` wybiera klucz według hosta — `nexus_update_check_url` →
   klucz Nexus (`nexus_cup_public_key`), pozostałe serwery → klucz upstream (CWS, komponenty).
4. Pakiety: CRX3 z instalatorem (`crx3.path`/`arguments`), łatki zucchini dla buforowanych wersji,
   kanały `stable ⊂ beta ⊂ dev`, wycofanie tylko z `rollback_allowed` i prefiksem wersji.

## Konsekwencje

- Wydanie publikuje CRX3 i łatki na CDN oraz dopisuje wpis do katalogu wydań (pipeline F12).
- Klucz produkcyjny powstaje w magazynie sekretów (B-04); klucz deweloperski — lokalnie, poza git.
- Raporty awarii i dzienniki zdarzeń trafiają na wolumen; dalsze przetwarzanie należy do platformy.
