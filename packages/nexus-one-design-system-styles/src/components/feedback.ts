// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/components/feedback.ts
// Responsibility:   Implements feedback.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
export const feedbackCss = `
.nx-spinner {
  display: inline-block; flex: none;
  width: var(--nx-size-icon-md); height: var(--nx-size-icon-md);
  border: 2px solid currentColor; border-right-color: transparent; border-radius: var(--nx-radius-full);
  animation: nx-spin 800ms linear infinite;
}
.nx-spinner[data-size='sm'] { width: var(--nx-size-icon-sm); height: var(--nx-size-icon-sm); }
.nx-spinner[data-size='lg'] { width: 32px; height: 32px; border-width: 3px; }
@keyframes nx-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .nx-spinner { animation: nx-pulse 1600ms ease-in-out infinite; }
}
@keyframes nx-pulse { 50% { opacity: 0.4; } }

.nx-progress {
  position: relative; overflow: hidden;
  height: 4px; border-radius: var(--nx-radius-full);
  background: var(--nx-color-bg-surface-sunken);
}
.nx-progress__bar {
  position: absolute; inset: 0;
  background: var(--nx-color-accent-default);
  transform-origin: left center;
  transform: scaleX(var(--nx-progress, 0));
  transition: transform var(--nx-motion-duration-moderate) var(--nx-motion-easing-standard);
}
.nx-progress[data-indeterminate] .nx-progress__bar {
  transform: translateX(-100%) scaleX(0.4);
  animation: nx-progress-indeterminate 1400ms var(--nx-motion-easing-standard) infinite;
}
@keyframes nx-progress-indeterminate {
  from { transform: translateX(-40%) scaleX(0.4); }
  to { transform: translateX(100%) scaleX(0.4); }
}
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
