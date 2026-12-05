// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/components/button.ts
// Responsibility:   Implements button.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { stateLayerCss } from '../state-layer.js';

export const buttonCss = `
.nx-button, .nx-icon-button {
  display: inline-flex; align-items: center; justify-content: center; gap: var(--nx-space-200);
  height: var(--nx-size-control-md);
  padding: 0 var(--nx-space-400);
  border: var(--nx-border-width-thin) solid transparent;
  border-radius: var(--nx-radius-md);
  font: var(--nx-typography-label);
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  text-decoration: none;
  transition: transform var(--nx-motion-duration-fast) var(--nx-motion-easing-standard);
}
.nx-button:active:not(:disabled, [aria-disabled='true']),
.nx-icon-button:active:not(:disabled, [aria-disabled='true']) { transform: scale(var(--nx-motion-scale-press)); }
.nx-button[data-size='sm'], .nx-icon-button[data-size='sm'] { height: var(--nx-size-control-sm); padding: 0 var(--nx-space-300); }
.nx-button[data-size='lg'], .nx-icon-button[data-size='lg'] { height: var(--nx-size-control-lg); padding: 0 var(--nx-space-500); font: var(--nx-typography-title-sm); }
.nx-button[data-variant='primary'], .nx-icon-button[data-variant='primary'] { background: var(--nx-color-accent-default); color: var(--nx-color-fg-on-accent); }
.nx-button[data-variant='secondary'], .nx-icon-button[data-variant='secondary'] { background: var(--nx-color-bg-surface); color: var(--nx-color-fg-default); border-color: var(--nx-color-border-strong); }
.nx-button[data-variant='ghost'], .nx-icon-button[data-variant='ghost'] { background: transparent; color: var(--nx-color-fg-default); }
.nx-button[data-variant='danger'], .nx-icon-button[data-variant='danger'] { background: var(--nx-color-status-danger-solid); color: var(--nx-color-status-danger-on-solid); }
.nx-button:disabled, .nx-button[aria-disabled='true'],
.nx-icon-button:disabled, .nx-icon-button[aria-disabled='true'] { opacity: var(--nx-opacity-disabled); cursor: not-allowed; }
.nx-button[aria-busy='true'] { cursor: progress; }
.nx-button[aria-busy='true'] .nx-button__label { opacity: 0; }
.nx-button__spinner { position: absolute; inset: 0; margin: auto; }
.nx-icon-button { width: var(--nx-size-control-md); padding: 0; }
.nx-icon-button[data-size='sm'] { width: var(--nx-size-control-sm); padding: 0; }
.nx-icon-button[data-size='lg'] { width: var(--nx-size-control-lg); padding: 0; }
.nx-button svg, .nx-icon-button svg { width: var(--nx-size-icon-sm); height: var(--nx-size-icon-sm); flex: none; }
${stateLayerCss('.nx-button')}
${stateLayerCss('.nx-icon-button')}
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
