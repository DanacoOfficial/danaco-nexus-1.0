# Semgrep — kod źródłowy (2026-09-30)

Reguły: `p/typescript`, `p/owasp-top-ten`, `p/secrets` (dla `nexus-mail` także `p/react`); bez testów,
`node_modules`, buildów. Surowe wyniki: `logs/security/semgrep-*.json`.

| Repozytorium | Znaleziska | Działanie |
|---|---|---|
| `nexus-mail-accounts` | **ERROR** `gcm-no-tag-length` (`src/crypto/secret-box.ts`) | poprawione: deszyfrowanie wymaga 16-bajtowego znacznika GCM; test ze skróconym znacznikiem |
| `nexus-mail` (BFF) | ten sam wzorzec w `packages/bff/src/crypto.ts` (znaleziony przeglądem po powyższym) | poprawione tak samo; test w `apps/web` |
| wszystkie z CI | WARNING `github-actions-mutable-action-tag` | akcje przypięte do SHA (`actions/checkout`, `actions/setup-node`, `pnpm/action-setup`) z tagiem w komentarzu |
| wszystkie Node | MEDIUM `pnpm-minimum-release-age`, `pnpm-block-exotic-sub-dependencies`, `pnpm-trust-policy` | dopisane do `pnpm-workspace.yaml`: `minimumReleaseAge: 1440`, `blockExoticSubdeps: true`, `trustPolicy: no-downgrade` |

## Wyjątek polityki zaufania

`trustPolicy: no-downgrade` odrzuca `why-is-node-running@3.2.2` (zależność deweloperska vitest):
wersja nie ma atestacji pochodzenia, którą miały wcześniejsze. Pakiet działa wyłącznie w testach
(diagnostyka otwartych uchwytów), wersja jest przypięta sumą kontrolną w pliku lock; wpisany do
`trustPolicyExclude` z komentarzem. Przy aktualizacji vitest wyjątek zostanie usunięty, jeśli nowa wersja
odzyska atestację. W monorepo klientów to samo dotyczy `semver@6.3.1` (Babel przez Expo, tylko czas
budowania; wersja starsza niż atestacje npm).

Wynik po poprawkach: brak High/Critical/ERROR.
