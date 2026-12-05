// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/incoming-router.ts
// Responsibility:   Implements incoming-router.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Incoming } from './shell.js';

export interface IncomingHandlers {
  mailto: (url: string) => Promise<void> | void;
  authCallback: (url: string) => Promise<void> | void;
  file: (path: string, extension: string) => Promise<void> | void;
}

/** Hands what the system sent to the app to the part of the interface that deals with it. */
export async function routeIncoming(item: Incoming, handlers: IncomingHandlers): Promise<void> {
  switch (item.kind) {
    case 'mailto':
      await handlers.mailto(item.url);
      return;
    case 'authCallback':
      await handlers.authCallback(item.url);
      return;
    case 'file':
      await handlers.file(item.path, item.extension);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
