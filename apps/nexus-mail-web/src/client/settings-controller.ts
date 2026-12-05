// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/settings-controller.ts
// Responsibility:   Implements settings-controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  DEFAULT_SETTINGS,
  parseSettings,
  type SettingsApi,
  type UserSettings,
} from '@nexus-mail/jmap-client';

const CACHE_KEY = 'nm-settings';

export interface SettingsState {
  settings: UserSettings;
  loaded: boolean;
  /** The last change could not be stored on the server. */
  error: boolean;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * Preferences of the person. They live in the account, so every client agrees; a copy in the browser
 * lets the interface open with the right layout and language before (or without) the server.
 */
export class SettingsController {
  private state: SettingsState;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly api: Pick<SettingsApi, 'load' | 'update'> | null,
    private readonly storage: Store | null = null,
  ) {
    this.state = { settings: this.cached(), loaded: false, error: false };
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly snapshot = (): SettingsState => this.state;

  private cached(): UserSettings {
    try {
      const stored = this.storage?.getItem(CACHE_KEY);
      return stored ? parseSettings(JSON.parse(stored)) : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  private remember(settings: UserSettings): void {
    try {
      this.storage?.setItem(CACHE_KEY, JSON.stringify(settings));
    } catch {
      // The browser may refuse storage (private window); the server copy stays authoritative.
    }
  }

  private set(next: Partial<SettingsState>): void {
    this.state = { ...this.state, ...next };
    for (const listener of this.listeners) listener();
  }

  async load(): Promise<void> {
    if (!this.api) return;
    try {
      const settings = await this.api.load();
      this.remember(settings);
      this.set({ settings, loaded: true, error: false });
    } catch {
      this.set({ loaded: true, error: true });
    }
  }

  /** Applies the change at once and stores it; on failure the screen keeps the change and flags the error. */
  async update(change: Partial<UserSettings>): Promise<void> {
    const optimistic = parseSettings({ ...this.state.settings, ...change });
    this.remember(optimistic);
    this.set({ settings: optimistic });
    if (!this.api) return;
    try {
      const stored = await this.api.update(change);
      this.remember(stored);
      this.set({ settings: stored, error: false });
    } catch {
      this.set({ error: true });
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
