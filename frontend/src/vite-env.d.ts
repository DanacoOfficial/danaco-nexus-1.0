/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Dozwolone pochodzenia rodzica panelu osadzonego (?widok=panel), np. chrome-extension://<identyfikator>. */
  readonly VITE_PANEL_PARENT_ORIGINS?: string;
}
