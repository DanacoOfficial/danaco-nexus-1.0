// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/prerender/pwa-server.ts
// Responsibility:   Implements pwa-server.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Zastępnik `src/pwa.ts` w budowie serwerowej (prerender): na serwerze nie ma okna, service
// workera ani zdarzeń instalacji, więc strona rysuje się jak dla gościa w zwykłej karcie.
// Podstawia go `vite.config.ts` (alias) wyłącznie przy `vite build --ssr`; przeglądarka używa `src/pwa.ts`.

export function isStandalone(): boolean {
  return false;
}

export function jestOknemAplikacji(): boolean {
  return false;
}

export function isIos(): boolean {
  return false;
}

export function setupPwa(): void {}

export interface PwaState {
  canInstall: boolean;
  iosHint: boolean;
  updateReady: boolean;
  install: () => Promise<void>;
  update: () => void;
}

const STAN: PwaState = {
  canInstall: false,
  iosHint: false,
  updateReady: false,
  install: async () => undefined,
  update: () => undefined,
};

export function usePwa(): PwaState {
  return STAN;
}

export function useSamaAktualizacja(): void {}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
