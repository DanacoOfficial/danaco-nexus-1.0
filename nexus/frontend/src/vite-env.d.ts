// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Dozwolone pochodzenia rodzica panelu osadzonego (?widok=panel), np. chrome-extension://<identyfikator>. */
  readonly VITE_PANEL_PARENT_ORIGINS?: string;
}
