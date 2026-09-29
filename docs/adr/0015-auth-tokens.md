---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0015. Tokeny: JWT EdDSA z JWKS, refresh token z rotacją i wykrywaniem ponownego użycia

## Kontekst i problem

Usługi (Account, Sync, Cloud, asystent) i przeglądarka potrzebują uwierzytelniania bez współdzielonego sekretu,
z możliwością unieważnienia sesji i rotacji kluczy.

## Decyzja

| Element | Wybór |
|---|---|
| Access token | JWT, `alg=EdDSA` (Ed25519), ważność 10 min, `kid` w nagłówku, `aud` per usługa, `sid` (sesja), `amr` (metody uwierzytelnienia) |
| Publikacja kluczy | `GET /.well-known/jwks.json`, cache 5 min; dwa aktywne klucze (bieżący + następny), rotacja co 30 dni, poprzedni publikowany 24 h po rotacji |
| Przechowywanie kluczy prywatnych | tabela `signing_keys` zaszyfrowana kluczem KEK (AES-256-GCM, `NEXUS_KEK` z menedżera sekretów/KMS) |
| Refresh token | 256-bitowy losowy, przechowywany jako SHA-256; rodzina tokenów (`family_id`); każda wymiana unieważnia poprzedni; ponowne użycie unieważnionego → unieważnienie całej rodziny i zdarzenie audytu `refresh_token_reuse` |
| Ważność sesji | 30 dni bezczynności, 180 dni maksymalnie |
| Sesje przeglądarki | refresh token przechowywany przez przeglądarkę w OSCrypt (DPAPI/Keychain/libsecret) |
| Portal | refresh token w ciasteczku `__Host-nx_rt` (`HttpOnly; Secure; SameSite=Strict; Path=/`), access token w pamięci |

## Konsekwencje

- Dobre: usługi weryfikują tokeny lokalnie; Ed25519 — krótkie podpisy, szybka weryfikacja.
- Dobre: kradzież refresh tokenu jest wykrywana przy pierwszym równoległym użyciu.
- Złe: unieważnienie access tokenu działa z opóźnieniem do 10 min; dla operacji krytycznych usługi sprawdzają
  `sid` w Valkey (lista unieważnionych sesji z TTL = pozostała ważność tokenu).
