import { defineComponents } from '@nexus/lit';
import { ChromeBridge, type BrowserBridge } from './browser-bridge.js';
import { loadBrowserStrings } from './i18n.js';

let bridge: BrowserBridge | undefined;

/** Bridge used by page elements; the browser's by default, a fake one in tests. */
export function pageBridge(): BrowserBridge {
  bridge ??= new ChromeBridge();
  return bridge;
}

export function setPageBridge(value: BrowserBridge): void {
  bridge = value;
}

/**
 * Starts a WebUI page: localised strings from the browser first, then the element definitions, so
 * elements already in the page's HTML render in the user's language from the start. Design System
 * components are registered explicitly: importing `@nexus/lit` alone defines nothing.
 */
export async function startPage(define: () => void): Promise<void> {
  await loadBrowserStrings().catch(() => undefined);
  defineComponents();
  define();
  // Side panels stay hidden until the page reports it has rendered.
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  globalThis.chrome?.send?.('showUI', []);
}

export function defineElement(tag: string, constructor: CustomElementConstructor): void {
  if (!customElements.get(tag)) customElements.define(tag, constructor);
}
