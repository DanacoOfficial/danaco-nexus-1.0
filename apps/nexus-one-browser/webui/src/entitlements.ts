// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/entitlements.ts
// Responsibility:   Implements entitlements.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { BrowserBridge } from './browser-bridge.js';
import { nexusError } from './nexus-chat.js';
import { authorizedFetch } from './services.js';

/** Answer of `GET /api/nexus-one/uprawnienia`; accounts without a plan get one too. */
export interface Entitlements {
  plan: string | null;
  aktywny: boolean;
  asystent: boolean;
  chmura: boolean;
  kredyty: number | null;
  zakup_url: string;
}

export type EntitlementsState =
  { kind: 'signed-out' } | { kind: 'ready'; value: Entitlements } | { kind: 'unavailable' };

/** The browser reads the entitlements at start and every 15 minutes (Nexus contract §3). */
export const ENTITLEMENTS_INTERVAL_MS = 15 * 60 * 1000;

export async function fetchEntitlements(
  fetchImpl: typeof fetch,
  api: string,
): Promise<Entitlements> {
  const response = await fetchImpl(`${api}/api/nexus-one/uprawnienia`);
  if (!response.ok) throw await nexusError(response);
  return (await response.json()) as Entitlements;
}

/** The plan code as a name: "bez_limitu" becomes "Bez limitu". */
export function planName(code: string): string {
  const words = code.replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Keeps the account's entitlements current while a page is open: once on start, then every 15
 * minutes, and again when the account signs in or out.
 */
export class EntitlementsWatcher {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly bridge: BrowserBridge,
    private readonly onChange: (state: EntitlementsState) => void,
    private readonly fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis),
  ) {}

  start(): void {
    this.bridge.onAccountChanged(() => void this.refresh());
    void this.refresh();
    this.timer = setInterval(() => void this.refresh(), ENTITLEMENTS_INTERVAL_MS);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  async refresh(): Promise<void> {
    try {
      const config = await this.bridge.getServiceConfig();
      if (!config.signedIn) {
        this.onChange({ kind: 'signed-out' });
        return;
      }
      const value = await fetchEntitlements(
        authorizedFetch(this.bridge, 'assistant', this.fetchImpl),
        config.assistantApi,
      );
      this.onChange({ kind: 'ready', value });
    } catch {
      this.onChange({ kind: 'unavailable' });
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
