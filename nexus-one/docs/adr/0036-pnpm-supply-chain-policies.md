# ADR-0036: Polityki łańcucha dostaw pnpm

- Status: zaakceptowana
- Data: 2026-09-30

## Kontekst
Semgrep (`pnpm-*`) wskazał brak jawnych polityk instalacji w `pnpm-workspace.yaml` repozytoriów
Account, Cloud, Copilot i Design System. Zalecane wartości (`minimumReleaseAge: 10080`) łamały
`pnpm install --frozen-lockfile`: lockfile zawiera świeże wydania (np. `@img/sharp-*` 0.35.5
z 27.09), wprowadzone poprawkami bezpieczeństwa. `trustPolicy: no-downgrade` odrzucał
`semver@6.3.1` i `why-is-node-running@3.2.2` — starsze wydania bez atestacji, podczas gdy nowsze
wersje tych pakietów ją mają.

## Decyzja
- `blockExoticSubdeps: true` — zależności przechodnie tylko z rejestru.
- `minimumReleaseAge: 1440` (doba) — kompromis między ochroną przed przejętym wydaniem a szybkim
  wdrażaniem poprawek; wyjątki punktowe w `minimumReleaseAgeExclude`.
- `trustPolicy: no-downgrade` z `trustPolicyExclude: [semver, why-is-node-running]`.
- Każda zmiana polityki sprawdzana `pnpm install --frozen-lockfile` we wszystkich czterech repozytoriach.

## Konsekwencje
- Nowe wydanie zależności trafia do lockfile najwcześniej po dobie.
- Wyjątki trust policy dotyczą całych pakietów — przegląd przy każdej aktualizacji głównej wersji.
