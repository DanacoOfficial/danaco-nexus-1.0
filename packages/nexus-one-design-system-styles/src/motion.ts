// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/motion.ts
// Responsibility:   Implements motion.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Motion system utilities. Choreography rules (see docs/design-system/motion.md):
 * - enter: decelerate easing, opacity + short travel towards the final position;
 * - exit: accelerate/exit easing, 2/3 of the enter duration, opacity only;
 * - containers enter before their content; list items stagger by --nx-motion-stagger.
 */
export const motionCss = `
@keyframes nx-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes nx-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes nx-rise-in {
  from { opacity: 0; transform: translateY(var(--nx-motion-distance-md)); }
  to { opacity: 1; transform: none; }
}
@keyframes nx-panel-in-end {
  from { opacity: 0; transform: translateX(var(--nx-motion-distance-panel)); }
  to { opacity: 1; transform: none; }
}
@keyframes nx-panel-in-start {
  from { opacity: 0; transform: translateX(calc(-1 * var(--nx-motion-distance-panel))); }
  to { opacity: 1; transform: none; }
}

/* View transitions between pages and sections. */
.nx-view-enter { animation: nx-rise-in var(--nx-motion-duration-slow) var(--nx-motion-easing-decelerate) both; }
.nx-view-exit { animation: nx-fade-out var(--nx-motion-duration-moderate) var(--nx-motion-easing-exit) both; }
::view-transition-old(root) { animation: nx-fade-out var(--nx-motion-duration-moderate) var(--nx-motion-easing-exit) both; }
::view-transition-new(root) { animation: nx-rise-in var(--nx-motion-duration-slow) var(--nx-motion-easing-decelerate) both; }

/* Side panels (sidebar modules, sheets). */
.nx-panel[data-side='end'][data-state='open'] { animation: nx-panel-in-end var(--nx-motion-duration-slow) var(--nx-motion-easing-decelerate) both; }
.nx-panel[data-side='start'][data-state='open'] { animation: nx-panel-in-start var(--nx-motion-duration-slow) var(--nx-motion-easing-decelerate) both; }
.nx-panel[data-state='closing'] { animation: nx-fade-out var(--nx-motion-duration-moderate) var(--nx-motion-easing-exit) both; }

/* Staggered lists: set --nx-index on each item. */
.nx-stagger > * {
  animation: nx-rise-in var(--nx-motion-duration-moderate) var(--nx-motion-easing-decelerate) both;
  animation-delay: calc(var(--nx-index, 0) * var(--nx-motion-stagger));
}

/* Hover lift for tiles (new tab shortcuts, collection cards). */
.nx-hover-lift { transition: transform var(--nx-motion-duration-fast) var(--nx-motion-easing-standard); }
.nx-hover-lift:hover { transform: scale(var(--nx-motion-scale-hover)); }
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
