# Dla zespołu Danaco Nexus: service worker przejmuje logowanie OAuth (BLOCKERS B-13)

## Objaw
Logowanie Nexus One (i każdego klienta OIDC Nexusa w przeglądarce) kończy się stroną aplikacji
„Błąd 404 — Tu nic nie ma” z adresem `/oauth/authorize`. Serwer odpowiada poprawnie (`302` do
`redirect_uri`), ale przeglądarka nie wysyła żądania do serwera.

## Przyczyna
`sw.js` (Workbox, zmieniony 1.10.2026 ok. 11:19 UTC; przedsionek i `https://danaco-nexus.pl`) ma
`NavigationRoute(createHandlerBoundToURL("/index.html"), { denylist: [...] })`. Na liście nie ma
`/oauth/` ani `/.well-known/`. Gdy profil przeglądarki otworzył wcześniej stronę Nexusa (albo
sama strona `/zaloguj` zdąży zarejestrować service workera), nawigacja do
`/oauth/authorize?...` jest obsłużona przez service workera jako SPA → router SPA nie zna trasy → 404.

## Poprawka (aplikacja Nexus, konfiguracja Workbox)
Dopisać do `navigateFallbackDenylist` / `denylist` `NavigationRoute`:

```js
/^\/oauth\//,
/^\/\.well-known\//,
```

(analogicznie do istniejących `/^\/api\//`, `/^\/portal(?:[/?]|$)/`).

## Sprawdzenie
1. Wdrożyć na przedsionek.
2. `curl -s https://test.danaco-nexus.pl/sw.js | grep -o 'denylist:\[[^]]*'` zawiera `oauth`.
3. Z obszaru nexus-one2: `node infrastruktura/e2e/sync-two-browsers.mjs chromium/src/out/linux-x64/chrome`
   (logowanie dwóch przeglądarek i synchronizacja zakładki) — oczekiwane `OK` we wszystkich krokach.
