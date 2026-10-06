#!/usr/bin/env bash
# Przenosi do witryny zasoby marki przygotowane pod WWW i zapisuje ich sumy SHA-256.
#
#   narzedzia/zasoby.sh              — kopiuje z pakietów marki (domyślnie /danaco-projects/danaco-nexus-1.0/nexus/kod)
#   ZASOBY_ZRODLO=/inny/katalog narzedzia/zasoby.sh
#
# Pakiety marki (logo/, landing/, design-tokens/, branding/) leżą poza gitem, obok aplikacji. Do tego
# repozytorium trafia wyłącznie lista niżej: SVG, WOFF2, WebP i AVIF, JS i CSS modułów teł oraz ekranu
# ładowania, arkusz tokenów i obraz OG. Oryginały (PNG 4K, nagrania MP4 i WebM, makiety) zostają
# w pakietach — decyzję o Git LFS opisuje README.md. Pliki modułów kopiujemy bez zmian: ich autorem
# jest zespół „Tła i ekran ładowania”, a poprawki wracają do pakietu, nie do kopii.
set -euo pipefail

KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ZRODLO="${ZASOBY_ZRODLO:-/danaco-projects/danaco-nexus-1.0/nexus/kod}"
SUMY="$KORZEN/narzedzia/zasoby.sha256"
OXIPNG="${OXIPNG:-/danaco/programy/bin/oxipng}"

[ -d "$ZRODLO/landing" ] || { echo "Nie ma pakietów marki w $ZRODLO (ZASOBY_ZRODLO)." >&2; exit 1; }

# źródło (względem pakietów marki) → cel (względem repozytorium witryny)
LISTA=$(cat <<'KONIEC'
design-tokens/dist/tokens.css                        src/style/tokens.css
landing/strona/kroje/figtree.woff2                   public/kroje/figtree.woff2
landing/strona/kroje/inter.woff2                     public/kroje/inter.woff2
landing/strona/kroje/cascadia.woff2                  public/kroje/cascadia.woff2
landing/strona/zasoby/babcia-stara.webp              public/zasoby/babcia-stara.webp
landing/strona/zasoby/babcia-stara-400.webp          public/zasoby/babcia-stara-400.webp
landing/strona/zasoby/babcia-kolor.webp              public/zasoby/babcia-kolor.webp
landing/strona/zasoby/babcia-ostra.webp              public/zasoby/babcia-ostra.webp
landing/strona/zasoby/babcia-ostra-400.webp          public/zasoby/babcia-ostra-400.webp
landing/strona/zasoby/skan-przed.webp                public/zasoby/skan-przed.webp
landing/strona/zasoby/skan-po.webp                   public/zasoby/skan-po.webp
logo/svg/logo-horizontal-on-dark.svg                 public/marka/logo/logo-horizontal-on-dark.svg
logo/svg/logo-horizontal-on-light.svg                public/marka/logo/logo-horizontal-on-light.svg
logo/svg/symbol.svg                                  public/marka/logo/symbol.svg
logo/svg/monogram.svg                                public/marka/logo/monogram.svg
logo/svg/favicon-16.svg                              public/marka/logo/favicon-16.svg
logo/svg/favicon-32.svg                              public/marka/logo/favicon-32.svg
logo/pwa/favicon.svg                                 public/favicon.svg
logo/pwa/favicon.ico                                 public/favicon.ico
logo/pwa/apple-touch-icon.png                        public/apple-touch-icon.png
landing/ladowanie/ladowanie.js                       public/ladowanie/ladowanie.js
landing/ladowanie/ladowanie.css                      public/ladowanie/ladowanie.css
landing/tla/swit/swit.js                             public/tla/swit/swit.js
landing/tla/swit/swit.css                            public/tla/swit/swit.css
branding/ilustracje/zastosowania/og-1200x630.png     public/og/nexus-1200x630.png
KONIEC
)
# Tła WebGL: moduł, arkusz i statyczne klatki zastępcze (arkusz modułu wskazuje je ścieżką względną).
for tlo in aurora konstelacja luk noc; do
  LISTA+=$'\n'"landing/tla/$tlo/$tlo.js public/tla/$tlo/$tlo.js"
  LISTA+=$'\n'"landing/tla/$tlo/$tlo.css public/tla/$tlo/$tlo.css"
  for kadr in 1920x1080 3840x2160 1170x2532; do
    for format in avif webp; do
      LISTA+=$'\n'"landing/tla/$tlo/$tlo-$kadr.$format public/tla/$tlo/$tlo-$kadr.$format"
    done
  done
done

: > "$SUMY.nowe"
while read -r zrodlo cel; do
  [ -n "$zrodlo" ] || continue
  [ -f "$ZRODLO/$zrodlo" ] || { echo "Brak pliku w pakiecie marki: $zrodlo" >&2; exit 1; }
  mkdir -p "$(dirname "$KORZEN/$cel")"
  install -m 0644 "$ZRODLO/$zrodlo" "$KORZEN/$cel"
  case "$cel" in
    # Obraz OG z pakietu ma zapas bezstratnej kompresji; optymalizacja nie zmienia pikseli.
    *.png) [ -x "$OXIPNG" ] && "$OXIPNG" -q -o 4 --strip safe "$KORZEN/$cel" ;;
  esac
  printf '%s  %s  ← %s\n' "$(sha256sum "$KORZEN/$cel" | cut -d' ' -f1)" "$cel" "$zrodlo" >> "$SUMY.nowe"
done <<< "$LISTA"
mv "$SUMY.nowe" "$SUMY"
echo "Zasoby marki: $(wc -l < "$SUMY") plików, sumy w ${SUMY#"$KORZEN/"}."
