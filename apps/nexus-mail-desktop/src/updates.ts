// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/updates.ts
// Responsibility:   Implements updates.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
export type UpdateStatus =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'up-to-date' }
  | { kind: 'available'; version: string }
  | { kind: 'installing'; version: string }
  | { kind: 'failed' }
  /** Checking is switched off: the update server does not answer (404) or the build has no signing key. */
  | { kind: 'unavailable'; reason: UpdateUnavailable };

export type UpdateUnavailable = 'not-served' | 'no-key';

/**
 * Tells a missing update server or signing key from an ordinary failure. The updater plugin reports both as text:
 * a 404 or an unreadable release document means nothing is served at the address, a message about the public key
 * means the build cannot verify any update.
 */
export function classifyUpdateError(error: unknown): UpdateUnavailable | null {
  const text = (error instanceof Error ? error.message : String(error)).toLowerCase();
  if (/pubkey|public key|minisign/.test(text)) return 'no-key';
  if (/\b404\b|not found|valid release json|status code/.test(text)) return 'not-served';
  return null;
}

/** The update found by the updater plugin: signed by the release key, verified before it is installed. */
export interface FoundUpdate {
  version: string;
  downloadAndInstall: () => Promise<void>;
}

export interface UpdatePorts {
  check: () => Promise<FoundUpdate | null>;
  relaunch: () => Promise<void>;
}

export class UpdateService {
  private found: FoundUpdate | null = null;
  private current: UpdateStatus = { kind: 'idle' };
  private readonly listeners = new Set<(status: UpdateStatus) => void>();

  constructor(private readonly ports: UpdatePorts) {}

  get status(): UpdateStatus {
    return this.current;
  }

  subscribe(listener: (status: UpdateStatus) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private set(status: UpdateStatus): void {
    this.current = status;
    for (const listener of this.listeners) listener(status);
  }

  async check(): Promise<void> {
    // A server or key that is missing stays missing for the whole session, so the check is not repeated.
    if (this.current.kind === 'unavailable') return;
    this.set({ kind: 'checking' });
    try {
      this.found = await this.ports.check();
      this.set(this.found ? { kind: 'available', version: this.found.version } : { kind: 'up-to-date' });
    } catch (error) {
      this.found = null;
      const reason = classifyUpdateError(error);
      this.set(reason ? { kind: 'unavailable', reason } : { kind: 'failed' });
    }
  }

  /** Downloads the update found by the last check, installs it and restarts the app. */
  async install(): Promise<void> {
    const update = this.found;
    if (!update) return;
    this.set({ kind: 'installing', version: update.version });
    try {
      await update.downloadAndInstall();
      await this.ports.relaunch();
    } catch {
      this.set({ kind: 'failed' });
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
