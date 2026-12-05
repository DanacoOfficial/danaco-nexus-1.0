// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/base.ts
// Responsibility:   Implements base.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Document-level defaults shared by portals and WebUI pages. */
export const baseCss = `
*, *::before, *::after { box-sizing: border-box; }
:where(html) {
  background: var(--nx-color-bg-canvas);
  color: var(--nx-color-fg-default);
  font: var(--nx-typography-body);
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
:where(body) { margin: 0; }
:where(a) { color: var(--nx-color-accent-fg); text-underline-offset: 2px; }
:where(code, kbd, pre) { font: var(--nx-typography-code); }
:where(:focus-visible) {
  outline: var(--nx-size-focus-ring) solid var(--nx-color-border-focus);
  outline-offset: var(--nx-size-focus-offset);
}
.nx-visually-hidden {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0;
}
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
