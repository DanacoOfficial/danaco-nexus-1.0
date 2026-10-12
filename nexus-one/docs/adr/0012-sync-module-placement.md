---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0012. Serwer Sync jako moduł `nexus-account`, wdrażany jako osobny proces

## Kontekst i problem

Serwer Sync (ADR-0005) potrzebuje tożsamości konta i urządzeń (Account) oraz ma inny profil obciążenia
(częste, małe żądania protobuf; długie odpytywanie `GET_UPDATES`).

## Rozważane warianty

| Kryterium | Moduł w `nexus-account`, jeden proces | Moduł w `nexus-account`, osobny punkt wejścia | Osobne repozytorium/usługa |
|---|---|---|---|
| Dostęp do kont/urządzeń | bezpośredni | bezpośredni (wspólny kod, osobny proces) | przez API |
| Niezależne skalowanie | nie | tak | tak |
| Transakcja „usuń konto + dane sync” | jedna | jedna (ta sama baza, schemat `sync`) | rozproszona |
| Liczba repozytoriów | 6 | 6 | 7 (niezgodne ze strukturą zlecenia) |

## Decyzja

Wariant środkowy: kod w `sync/src/sync/` (schemat bazy `sync`), dwa punkty wejścia:
`main.ts` (API kont) i `sync-main.ts` (endpoint `/chrome-sync/command`), osobne Deploymenty w Helm
i osobne HPA (Helm usunięty decyzją właściciela z 12.10.2026, ADR-0040; dwa procesy działają dziś w osobnych kontenerach Compose). Tokeny dostępu weryfikowane lokalnie przez JWKS, bez wywołań sieciowych.

## Konsekwencje

- Dobre: skalowanie Sync niezależne od logowania; usunięcie konta (RODO) usuwa dane sync w jednej transakcji.
- Złe: wspólna baza — obciążenie Sync wpływa na Account; łagodzone osobną pulą połączeń i repliką odczytu.
