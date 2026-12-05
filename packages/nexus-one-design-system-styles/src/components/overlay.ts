// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/components/overlay.ts
// Responsibility:   Implements overlay.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { stateLayerCss } from '../state-layer.js';

export const overlayCss = `
.nx-dialog {
  width: min(560px, calc(100vw - 2 * var(--nx-space-600)));
  max-height: calc(100vh - 2 * var(--nx-space-1200));
  padding: 0; border: none;
  border-radius: var(--nx-radius-xl);
  background: var(--nx-color-bg-surface-raised);
  color: var(--nx-color-fg-default);
  box-shadow: var(--nx-elevation-dialog);
}
.nx-dialog[open] { display: grid; grid-template-rows: auto 1fr auto; animation: nx-dialog-in var(--nx-motion-duration-moderate) var(--nx-motion-easing-decelerate); }
.nx-dialog::backdrop { background: var(--nx-color-scrim); animation: nx-fade-in var(--nx-motion-duration-moderate) linear; }
.nx-dialog__header { display: flex; align-items: center; justify-content: space-between; gap: var(--nx-space-300); padding: var(--nx-space-500) var(--nx-space-600) var(--nx-space-200); }
.nx-dialog__heading { margin: 0; font: var(--nx-typography-title); }
.nx-dialog__body { padding: var(--nx-space-200) var(--nx-space-600); overflow: auto; color: var(--nx-color-fg-muted); }
.nx-dialog__footer { display: flex; justify-content: flex-end; gap: var(--nx-space-200); padding: var(--nx-space-400) var(--nx-space-600) var(--nx-space-500); }
@keyframes nx-dialog-in {
  from { opacity: 0; transform: translateY(var(--nx-motion-distance-md)) scale(var(--nx-motion-scale-enter)); }
  to { opacity: 1; transform: none; }
}

.nx-menu {
  min-width: 200px; margin: 0; padding: var(--nx-space-100);
  border: var(--nx-border-width-thin) solid var(--nx-color-border-default);
  border-radius: var(--nx-radius-lg);
  background: var(--nx-color-bg-surface-raised);
  color: var(--nx-color-fg-default);
  box-shadow: var(--nx-elevation-menu);
  list-style: none;
  transform-origin: var(--nx-menu-origin, top left);
}
.nx-menu:popover-open, .nx-menu[data-open] { animation: nx-menu-in var(--nx-motion-duration-fast) var(--nx-motion-easing-decelerate); }
.nx-menu__item {
  display: flex; align-items: center; gap: var(--nx-space-200); width: 100%;
  min-height: var(--nx-size-control-md); padding: 0 var(--nx-space-300);
  border: none; border-radius: var(--nx-radius-sm);
  background: transparent; color: inherit; font: var(--nx-typography-body); text-align: start; cursor: pointer;
}
.nx-menu__item:focus-visible { outline-offset: calc(-1 * var(--nx-size-focus-ring)); }
.nx-menu__item[data-tone='danger'] { color: var(--nx-color-status-danger-fg); }
.nx-menu__item[aria-disabled='true'] { opacity: var(--nx-opacity-disabled); cursor: not-allowed; }
.nx-menu__separator { height: 1px; margin: var(--nx-space-100) 0; background: var(--nx-color-border-default); }
@keyframes nx-menu-in {
  from { opacity: 0; transform: scale(var(--nx-motion-scale-enter)); }
  to { opacity: 1; transform: none; }
}
${stateLayerCss('.nx-menu__item')}

.nx-tooltip {
  position: fixed; z-index: var(--nx-z-index-tooltip);
  max-width: 280px; padding: var(--nx-space-100) var(--nx-space-200);
  border-radius: var(--nx-radius-sm);
  background: var(--nx-color-bg-inverse); color: var(--nx-color-fg-inverse);
  font: var(--nx-typography-caption);
  pointer-events: none;
  animation: nx-fade-in var(--nx-motion-duration-fast) linear;
}

.nx-toast-region {
  position: fixed; inset-block-end: var(--nx-space-600); inset-inline-end: var(--nx-space-600);
  z-index: var(--nx-z-index-toast);
  display: grid; gap: var(--nx-space-200); justify-items: end;
}
.nx-toast {
  display: flex; align-items: center; gap: var(--nx-space-300);
  min-width: 280px; max-width: 420px; padding: var(--nx-space-300) var(--nx-space-400);
  border-radius: var(--nx-radius-lg);
  border: var(--nx-border-width-thin) solid var(--nx-color-border-default);
  background: var(--nx-color-bg-surface-raised); color: var(--nx-color-fg-default);
  box-shadow: var(--nx-elevation-menu);
  font: var(--nx-typography-body);
  animation: nx-toast-in var(--nx-motion-duration-moderate) var(--nx-motion-easing-decelerate);
}
.nx-toast[data-tone='danger'] { border-color: var(--nx-color-status-danger-border); }
.nx-toast[data-tone='success'] { border-color: var(--nx-color-status-success-border); }
.nx-toast[data-tone='warning'] { border-color: var(--nx-color-status-warning-border); }
.nx-toast[data-tone='info'] { border-color: var(--nx-color-status-info-border); }
.nx-toast__message { flex: 1; }
@keyframes nx-toast-in {
  from { opacity: 0; transform: translateY(var(--nx-motion-distance-lg)); }
  to { opacity: 1; transform: none; }
}
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
