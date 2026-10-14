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
