// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/desktop-notifications.ts
// Responsibility:   Implements desktop-notifications.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** The part of the Tauri 2 IPC bridge the desktop window exposes to the webmail. */
interface TauriInternals {
  invoke: (command: string, args: Record<string, unknown>) => Promise<unknown>;
}

export type DesktopNotify = (title: string, body: string) => void;

/**
 * System notifications inside the Nexus Mail desktop app (Tauri 2), where the browser Push API is
 * unavailable: the open window already receives JMAP push, so new mail becomes a native
 * notification through the notification plugin. Returns null in an ordinary browser.
 */
export function desktopNotifier(
  host: { __TAURI_INTERNALS__?: TauriInternals } | undefined,
): DesktopNotify | null {
  const bridge = host?.__TAURI_INTERNALS__;
  if (!bridge) return null;
  return (title, body) => {
    void bridge.invoke('plugin:notification|notify', { options: { title, body } }).catch(() => undefined);
  };
}

/** True when a push state change reports new or changed mail. */
export function mailChanged(changed: Record<string, Record<string, string>>): boolean {
  return Object.values(changed).some((states) => 'Email' in states);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
