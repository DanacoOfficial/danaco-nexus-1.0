// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/page.ts
// Responsibility:   Implements page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { defineComponents } from '@nexus/lit';
import { ChromeBridge, type BrowserBridge } from './browser-bridge.js';
import { loadBrowserStrings, t, type StringKey } from './i18n.js';
import { applyTheme } from './theme.js';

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
 * components are registered explicitly: importing `@nexus/lit` alone defines nothing. The tab title
 * comes from the same strings, so it follows the browser language.
 */
export async function startPage(define: () => void, title?: StringKey): Promise<void> {
  await loadBrowserStrings().catch(() => undefined);
  if (title) document.title = t(title);
  await applyTheme(pageBridge());
  defineComponents();
  define();
  // Side panels stay hidden until the page reports it has rendered. Lit renders in a microtask;
  // a task later the first render is done. Not requestAnimationFrame: a panel that is not shown
  // yet gets no frames on Windows, so it would never ask to be shown.
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  globalThis.chrome?.send?.('showUI', []);
}

export function defineElement(tag: string, constructor: CustomElementConstructor): void {
  if (!customElements.get(tag)) customElements.define(tag, constructor);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
