# @nexus-mail/brand

Znak Nexus Mail wyprowadzony ze znaku Danaco Nexus (ADR-0013 w repozytorium koordynacji).

- `source/` — znak nadrzędny Danaco Nexus i obrys słowa „mail” (Figtree 500).
- `scripts/build-logos.py` — generuje `svg/` (sygnet, logo poziome jasne / ciemne / mono, `bimi.svg` w profilu SVG Tiny PS) oraz
  `svg/directions/` (cztery rozważane kierunki).
- `dokumentacja/` — podglądy kierunków i wybranego znaku.

Budowa: `python3 packages/brand/scripts/build-logos.py`.

- `scripts/build-assets.py` — z `svg/` buduje `dist/`: favicon (SVG, ICO), ikony PWA, ikony desktop
  (ICO, ICNS, PNG dla Linuksa i Tauri), Android adaptive icon (tło, pierwszy plan, monochrom),
  iOS AppIcon, splash screens, grafikę sklepu. Wymaga `rsvg-convert`.
