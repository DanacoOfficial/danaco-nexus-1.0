// Konfiguracja budowy witryny rodziny Danaco Nexus.
//
// Adresy stron są bez ukośnika na końcu i bez rozszerzenia (/portal/blog/<adres>) — tak jak dziś
// w portalu aplikacji — więc strona powstaje jako plik <ścieżka>.html, a Caddy podaje ją regułą
// `try_files {path} {path}.html` (wydania/caddy/witryna.szablon.caddy).
import { defineConfig } from "astro/config";
import witryna from "./src/dane/witryna.json" with { type: "json" };

export default defineConfig({
  site: witryna.adres,
  output: "static",
  trailingSlash: "never",
  build: {
    format: "file",
    assets: "_astro",
    inlineStylesheets: "never",
  },
  compressHTML: true,
  devToolbar: { enabled: false },
  prefetch: false,
  vite: {
    // Skrypty zawsze jako pliki (bez wstawiania w HTML): prostsza polityka CSP w etapie 2.
    build: { assetsInlineLimit: 0 },
  },
});
