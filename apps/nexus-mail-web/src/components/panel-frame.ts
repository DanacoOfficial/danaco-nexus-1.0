// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/panel-frame.ts
// Responsibility:   Implements panel-frame.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Frame of a panel that is either a floating window (`overlay` classes, role dialog) or a page of
 * the app (`embedded`: fills the content area, role region).
 */
export function panelFrame(
  embedded: boolean | undefined,
  overlay: string,
): { role: 'dialog' | 'region'; className: string } {
  return embedded
    ? { role: 'region', className: 'flex w-full max-w-3xl flex-col gap-3 overflow-y-auto p-5' }
    : { role: 'dialog', className: overlay };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
