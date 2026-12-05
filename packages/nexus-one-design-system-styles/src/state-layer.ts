// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/state-layer.ts
// Responsibility:   Implements state-layer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Interactive surfaces signal hover and press through a pseudo-element whose opacity animates.
 * Colour itself never transitions: the motion system only animates transform and opacity,
 * which stay on the compositor and never trigger paint.
 */
export const stateLayerCss = (selector: string) => `
${selector} { position: relative; isolation: isolate; }
${selector}::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: currentColor;
  opacity: 0;
  pointer-events: none;
  z-index: -1;
  transition: opacity var(--nx-motion-duration-fast) var(--nx-motion-easing-standard);
}
${selector}:hover:not(:disabled, [aria-disabled='true'])::before { opacity: var(--nx-opacity-state-hover); }
${selector}:active:not(:disabled, [aria-disabled='true'])::before { opacity: var(--nx-opacity-state-pressed); }
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
