// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/vite.config.ts
// Responsibility:   Implements vite.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";
import { NAWIGACJA_POZA_POWLOKA } from "./src/pwa-routes.ts";

// Edytory kodu i przeglądarka PDF (Monaco, CodeMirror, pdf.js wraz z procesami roboczymi) ładują się
// dopiero przy otwarciu pliku – poza wstępnym buforem, żeby nie ważyły na pierwszym uruchomieniu.
const CIEZKIE_PACZKI_PODGLADU = ["**/monaco-*.js", "**/codemirror-*.js", "**/pdfjs-*.js", "**/editor.worker-*.js", "**/pdf.worker*.js", "**/KodMonaco-*.css"];
// Budowa serwerowa prerenderu (`vite build --ssr src/entry-server.tsx --outDir dist-ssr`):
// bez service workera i z zastępnikiem `src/pwa.ts`, którego okno i worker nie mają na serwerze.
const PWA_SERWER = decodeURIComponent(new URL("./src/prerender/pwa-server.ts", import.meta.url).pathname);

const DESCRIPTION =
  "Osobisty asystent AI: rozmowa i przesyłanie plików – dokumenty, zdjęcia, PDF, OCR, audio, wideo i automatyzacja.";

export default defineConfig(({ isSsrBuild }) => ({
  resolve: isSsrBuild ? { alias: [{ find: /^(\.\.?\/)+pwa$/, replacement: PWA_SERWER }] } : undefined,
  plugins: [
    react(),
    tailwindcss(),
    ...(isSsrBuild ? [] : [VitePWA({
      registerType: "prompt",
      injectRegister: false,
      // Ikony, po które sięga przeglądarka; warianty 1024 px są dla sklepów z aplikacjami.
      includeAssets: [
        "favicon.svg",
        "favicon.ico",
        "apple-touch-icon.png",
        "icons/icon-192.png",
        "icons/icon-512.png",
        "icons/maskable-192.png",
        "icons/maskable-512.png",
        "icons/safari-pinned-tab.svg",
        // Znaczek powiadomienia rysuje worker także bez sieci.
        "icons/badge-96.png",
        "share-target.js",
      ],
      manifest: {
        id: "/",
        name: "Danaco Nexus",
        short_name: "Nexus",
        description: DESCRIPTION,
        lang: "pl",
        dir: "ltr",
        start_url: "/czat?source=pwa",
        scope: "/",
        display: "standalone",
        display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
        orientation: "any",
        background_color: "#0D0F17",
        theme_color: "#0D0F17",
        categories: ["productivity", "utilities", "business"],
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
        ],
        // Zrzuty ekranu w oknie instalacji (Android, Chrome/Edge na komputerze).
        screenshots: [
          {
            src: "/screenshots/wide.png",
            sizes: "1280x800",
            type: "image/png",
            form_factor: "wide",
            label: "Danaco Nexus – rozmowa z asystentem na komputerze",
          },
          {
            src: "/screenshots/narrow.png",
            sizes: "780x1688",
            type: "image/png",
            form_factor: "narrow",
            label: "Danaco Nexus na telefonie",
          },
        ],
        // Udostępnianie plików do Nexusa z innych aplikacji (Android, Windows).
        share_target: {
          action: "/share-target",
          method: "POST",
          enctype: "multipart/form-data",
          params: {
            title: "title",
            text: "text",
            url: "url",
            files: [
              {
                name: "files",
                accept: ["image/*", "application/pdf", "audio/*", "video/*", "text/*", "application/*"],
              },
            ],
          },
        },
        // Skróty z menu kontekstowego ikony (długie przytrzymanie na telefonie, prawy
        // przycisk na pulpicie). Android i Windows pokazują do czterech; dawaliśmy jeden,
        // więc menu instalacji było niemal puste. Kolejność od najczęstszego użycia.
        // Bez rozmowy głosowej: `/m/glos` nie jest modułem rejestru, tylko nakładką, a gdy
        // głos jest niedostępny, adres odsyła na czat — sprawdzone w przeglądarce. Skrót,
        // który czasem prowadzi gdzie indziej, jest gorszy niż brak skrótu.
        shortcuts: [
          {
            name: "Nowa rozmowa",
            short_name: "Nowa",
            url: "/czat?source=shortcut",
            icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
          },
          {
            name: "Obrazy",
            short_name: "Obrazy",
            url: "/m/obrazy?source=shortcut",
            icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
          },
          {
            name: "Pliki",
            short_name: "Pliki",
            url: "/m/pliki?source=shortcut",
            icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
          },
          {
            name: "Możliwości",
            short_name: "Możliwości",
            url: "/m/mozliwosci?source=shortcut",
            icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
          },
        ],
      },
      workbox: {
        // Lista dopuszczeń: wstępnie pobierana jest sama powłoka (kod, arkusze, kroje, znak).
        // Materiały idą z sieci i zostają w pamięci po obejrzeniu — reguły niżej.
        globPatterns: ["**/*.{js,css,html,webmanifest,woff2}", "znak/*.svg"],
        // Obrazy i kroje wiadomości e-mail czytają klienci poczty, nie aplikacja.
        globIgnores: ["marka/**", "podglad/**", ...CIEZKIE_PACZKI_PODGLADU],
        navigateFallback: "/index.html",
        // Adresy z prerenderu serwera i kanały z sieci, reszta tras aplikacji z powłoki (src/pwa-routes.ts).
        navigateFallbackDenylist: NAWIGACJA_POZA_POWLOKA,
        // Bez tego „/” trafiałoby do wstępnego bufora jako „/index.html” i omijało wykluczenia.
        directoryIndex: null,
        importScripts: ["/share-target.js"],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Plakaty, tła i zrzuty: z pamięci od razu, odświeżenie w tle. Nazwy są stałe,
            // więc „CacheFirst” podawałby treść sprzed podmiany nawet miesiąc.
            urlPattern: /\/(tla|film|kampania|ruch|screenshots)\/[^?]+\.(avif|webp|png|jpg)$/,
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "nexus-materialy-obrazy",
              expiration: { maxEntries: 80, maxAgeSeconds: 2592000 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Paczki podglądu i edytora: po pierwszym otwarciu pliku zostają w pamięci podręcznej.
            urlPattern: /\/assets\/(monaco|codemirror|pdfjs|editor\.worker|pdf\.worker)[^/]*\.js$/,
            handler: "CacheFirst",
            options: {
              cacheName: "nexus-podglad-edytor",
              expiration: { maxEntries: 60, maxAgeSeconds: 2592000 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Nagrania: odtwarzacz prosi o zakresy bajtów, a odpowiedzi 206 worker nie zapisze.
            urlPattern: /\/(film|kampania|ruch)\/[^?]+\.(mp4|webm|vtt)$/,
            handler: "NetworkOnly",
          },
        ],
      },
    })]),
  ],
  server: {
    proxy: { "/api": "http://127.0.0.1:8930", "/download": "http://127.0.0.1:8930" },
    // Test schematu zdarzeń SSE czyta `../../tools/nexus/events-sse/events-sse.json` (jedno źródło typów
    // serwera, interfejsu i Androida); bez zgody Vite odmawia plików spoza katalogu interfejsu.
    fs: { allow: [".."] },
  },
  build: {
    sourcemap: false,
    // Budowa serwerowa nie kopiuje `public/` ani nie czyści `dist/`: wynik idzie do `dist-ssr`.
    copyPublicDir: !isSsrBuild,
    // Wykaz plików kawałków klienta: prerender dołącza do strony arkusze jej leniwych kawałków
    // (strona produktu, karty cennika), żeby pierwszy rysunek miał komplet stylów.
    manifest: !isSsrBuild,
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        // Paczki edytorów i PDF mają stałe przedrostki nazw (wykluczone z wstępnego bufora wyżej).
        chunkFileNames: (chunk: { moduleIds: string[] }) => {
          const ids = chunk.moduleIds;
          const przedrostek = ids.some((id) => id.includes("/node_modules/monaco-editor/"))
            ? "monaco-"
            : ids.some((id) => id.includes("/node_modules/pdfjs-dist/"))
              ? "pdfjs-"
              : ids.some((id) => /\/node_modules\/(@codemirror|@lezer)\//.test(id))
                ? "codemirror-"
                : "";
          return `assets/${przedrostek}[name]-[hash].js`;
        },
        // React zmienia się rzadko, kod aplikacji przy każdym wydaniu: osobna paczka
        // zostaje w pamięci podręcznej i wydanie nie ciągnie biblioteki drugi raz.
        manualChunks: (id: string) =>
          /\/node_modules\/(react|react-dom|scheduler)\//.test(id) ? "react" : undefined,
      },
    },
  },
  // Limit 15 s na test: pełna kontrola repozytorium uruchamia równolegle zestawy wszystkich składników, a testy z
  // edytorem CodeMirror i Monaco przekraczały wtedy domyślne 5 s bez błędu w kodzie (w izolacji trwają do 3 s).
  test: { environment: "jsdom", testTimeout: 15_000 },
}));

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
