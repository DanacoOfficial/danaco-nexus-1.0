import type { BrowserBridge, DarkVariant } from './browser-bridge.js';

const DARK_SCHEME = '(prefers-color-scheme: dark)';

let variant: DarkVariant = 'dark';

// Without data-nx-theme a page knows only light and plain dark; AMOLED and Midnight stay in the frame.
function paint(): void {
  const root = document.documentElement;
  if (globalThis.matchMedia(DARK_SCHEME).matches) root.dataset.nxTheme = variant;
  else delete root.dataset.nxTheme;
}

export function setThemeVariant(value: DarkVariant): void {
  variant = value;
  paint();
}

export async function applyTheme(bridge: BrowserBridge): Promise<void> {
  try {
    variant = await bridge.getDarkVariant();
  } catch {
    variant = 'dark';
  }
  paint();
  globalThis.matchMedia(DARK_SCHEME).addEventListener('change', paint);
}
