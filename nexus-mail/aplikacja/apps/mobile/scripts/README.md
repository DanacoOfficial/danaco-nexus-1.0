# Skrypty aplikacji mobilnej

## Cel

Skrypty budowy: kopiowanie zasobów marki i budowa oczyszczacza HTML czytnika.

## Kto korzysta

Polecenia `pnpm run brand`, `typecheck` i `prebuild:*` oraz kontrola wydań Nexus Mail; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `sync-brand.mjs` | kopiuje zasoby aktywnego kierunku marki (ikony, ekran startowy, ikona powiadomień, grafiki sklepów) do `assets/brand/` i `fastlane/metadata/*/images/`; pliki są generowane i nie wchodzą do gita | zespół (git) | tak |
| `build-sanitizer.mjs` | buduje oczyszczacz HTML czytnika do `src/reader/sanitizer-script.generated.ts` (plik nie wchodzi do gita) | zespół (git) | tak |
| `sanitizer-entry.mjs` | punkt wejścia pakietu oczyszczacza (kod `@nexus-mail/domain` uruchamiany w ukrytym WebView) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny skrypt usuwa się poleceniem `git rm` razem z wpisem w wykazie.
