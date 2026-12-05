// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/service-worker.ts
// Responsibility:   Implements service-worker.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Registers `public/sw.js`, which keeps the app shell for offline start. */
export async function registerServiceWorker(
  container: Pick<ServiceWorkerContainer, 'register'> | undefined = typeof navigator === 'undefined'
    ? undefined
    : navigator.serviceWorker,
): Promise<boolean> {
  if (!container) return false;
  try {
    await container.register('/sw.js', { scope: '/' });
    return true;
  } catch {
    return false;
  }
}

/** At sign-out the worker drops what it stored, so the next person finds none of these pages. */
export async function clearServiceWorkerCache(
  container: Pick<ServiceWorkerContainer, 'getRegistration'> | undefined = typeof navigator === 'undefined'
    ? undefined
    : navigator.serviceWorker,
): Promise<void> {
  const registration = await container?.getRegistration('/').catch(() => undefined);
  registration?.active?.postMessage({ type: 'nexus-clear-cache' });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
