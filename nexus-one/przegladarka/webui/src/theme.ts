import type { BrowserBridge, DarkVariant } from './browser-bridge.js';

const DARK_SCHEME = '(prefers-color-scheme: dark)';

let variant: DarkVariant = 'dark';
let watching = false;

/**
 * Sets `data-nx-theme` on the page: the dark variant chosen in Nexus settings when the system
 * scheme is dark, nothing (the light theme) otherwise. Without it pages know only light and
 * plain dark, and AMOLED and Midnight reach the browser frame but not the pages.
 */
function paint(): void {
  const root = document.documentElement;
  if (globalThis.matchMedia(DARK_SCHEME).matches) root.dataset.nxTheme = variant;
  else delete root.dataset.nxTheme;
}

export function setThemeVariant(value: DarkVariant): void {
  variant = value;
  paint();
}

/** Reads the variant from the browser and keeps the page in step with the system scheme. */
export async function applyTheme(bridge: BrowserBridge): Promise<void> {
  try {
    variant = await bridge.getDarkVariant();
  } catch {
    variant = 'dark';
  }
  paint();
  if (!watching) {
    watching = true;
    globalThis.matchMedia(DARK_SCHEME).addEventListener('change', paint);
  }
}
