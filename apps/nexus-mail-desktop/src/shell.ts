// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/shell.ts
// Responsibility:   Implements shell.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { openUrl } from '@tauri-apps/plugin-opener';
import { KeychainError } from '@nexus-mail/client-core';

/** What the operating system handed to the app (see `incoming.rs` of the shell). */
export type Incoming =
  | { kind: 'mailto'; url: string }
  | { kind: 'authCallback'; url: string }
  | { kind: 'file'; path: string; extension: string };

export interface PickedFile {
  path: string;
  name: string;
  size: number;
}

export interface TrayLabels {
  open: string;
  compose: string;
  quit: string;
}

/** The commands of the Rust shell the interface uses; everything native goes through here. */
export interface Shell {
  /** The binary key a key directory serves at an address (a public host, key directory paths only); null when none. */
  directoryKey: (address: string) => Promise<Uint8Array | null>;
  secretGet: (name: string) => Promise<string | null>;
  secretSet: (name: string, value: string) => Promise<void>;
  secretDelete: (name: string) => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  uiReady: () => Promise<Incoming[]>;
  onIncoming: (handler: (item: Incoming) => void) => Promise<() => void>;
  openCompose: (seed: unknown) => Promise<string>;
  takeComposeSeed: () => Promise<unknown>;
  pickFiles: () => Promise<PickedFile[]>;
  readFile: (path: string) => Promise<Uint8Array>;
  saveFile: (name: string, bytes: Uint8Array, open: boolean) => Promise<string | null>;
  setUnread: (count: number, tooltip: string) => Promise<void>;
  setTrayLabels: (labels: TrayLabels) => Promise<void>;
  setCloseToTray: (enabled: boolean) => Promise<void>;
  quit: () => Promise<void>;
}

async function keychain<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    throw new KeychainError(error instanceof Error ? error.message : String(error));
  }
}

export const tauriShell: Shell = {
  directoryKey: async (address) => {
    const bytes = await invoke<number[] | null>('directory_key', { address });
    return bytes ? Uint8Array.from(bytes) : null;
  },
  secretGet: (name) => keychain(invoke<string | null>('secret_get', { name })),
  secretSet: (name, value) => keychain(invoke<undefined>('secret_set', { name, value })),
  secretDelete: (name) => keychain(invoke<undefined>('secret_delete', { name })),
  openExternal: (url) => openUrl(url),
  uiReady: () => invoke<Incoming[]>('ui_ready'),
  onIncoming: (handler) =>
    listen<Incoming>('incoming', (event) => {
      handler(event.payload);
    }),
  openCompose: (seed) => invoke<string>('open_compose', { seed: JSON.stringify(seed) }),
  takeComposeSeed: async () => {
    const seed = await invoke<string | null>('take_compose_seed');
    return seed === null ? null : (JSON.parse(seed) as unknown);
  },
  pickFiles: () => invoke<PickedFile[]>('pick_files'),
  readFile: async (path) => new Uint8Array(await invoke<ArrayBuffer>('read_file', { path })),
  saveFile: (name, bytes, open) =>
    invoke<string | null>('save_file', bytes, {
      headers: { 'x-file-name': encodeURIComponent(name), 'x-open': open ? '1' : '0' },
    }),
  setUnread: (count, tooltip) => invoke<undefined>('set_unread', { count, tooltip }),
  setTrayLabels: (labels) => invoke<undefined>('set_tray_labels', { labels }),
  setCloseToTray: (enabled) => invoke<undefined>('set_close_to_tray', { enabled }),
  quit: () => invoke<undefined>('quit'),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
