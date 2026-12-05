// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/components/navigation.ts
// Responsibility:   Implements navigation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { stateLayerCss } from '../state-layer.js';

export const navigationCss = `
.nx-tabs { position: relative; display: flex; gap: var(--nx-space-100); border-bottom: var(--nx-border-width-thin) solid var(--nx-color-border-default); }
.nx-tabs__tab {
  height: var(--nx-size-control-lg); padding: 0 var(--nx-space-400);
  border: none; border-radius: var(--nx-radius-md) var(--nx-radius-md) 0 0;
  background: transparent; color: var(--nx-color-fg-muted);
  font: var(--nx-typography-label); cursor: pointer;
}
.nx-tabs__tab[aria-selected='true'] { color: var(--nx-color-accent-fg); }
.nx-tabs__tab:focus-visible { outline-offset: calc(-1 * var(--nx-size-focus-ring)); }
/* The indicator is 1px wide and scaled to the tab width so that moving it is a pure transform. */
.nx-tabs__indicator {
  position: absolute; left: 0; bottom: -1px; width: 1px; height: 2px;
  background: var(--nx-color-accent-default);
  transform-origin: left center;
  transform: translateX(var(--nx-tab-x, 0px)) scaleX(var(--nx-tab-width, 0));
  transition: transform var(--nx-motion-duration-moderate) var(--nx-motion-easing-standard);
}
${stateLayerCss('.nx-tabs__tab')}
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
