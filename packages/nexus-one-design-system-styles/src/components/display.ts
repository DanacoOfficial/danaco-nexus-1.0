// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/components/display.ts
// Responsibility:   Implements display.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
export const displayCss = `
.nx-card {
  position: relative; isolation: isolate;
  padding: var(--nx-space-500);
  border: var(--nx-border-width-thin) solid var(--nx-color-border-default);
  border-radius: var(--nx-radius-lg);
  background: var(--nx-color-bg-surface);
  color: var(--nx-color-fg-default);
  box-shadow: var(--nx-elevation-card);
}
/* Raised shadow lives on a pseudo-element so hover animates opacity, never box-shadow. */
.nx-card[data-interactive]::after {
  content: ''; position: absolute; inset: -1px; border-radius: inherit;
  box-shadow: var(--nx-elevation-raised); opacity: 0; z-index: -1; pointer-events: none;
  transition: opacity var(--nx-motion-duration-moderate) var(--nx-motion-easing-standard);
}
.nx-card[data-interactive] { cursor: pointer; transition: transform var(--nx-motion-duration-moderate) var(--nx-motion-easing-standard); }
.nx-card[data-interactive]:hover { transform: translateY(calc(-1 * var(--nx-motion-distance-sm) / 2)); }
.nx-card[data-interactive]:hover::after { opacity: 1; }
.nx-card__heading { margin: 0 0 var(--nx-space-200); font: var(--nx-typography-title-sm); }

.nx-badge {
  display: inline-flex; align-items: center; gap: var(--nx-space-100);
  height: 20px; padding: 0 var(--nx-space-200);
  border-radius: var(--nx-radius-full);
  font: var(--nx-typography-caption); font-weight: var(--nx-font-weight-medium);
  background: var(--nx-color-bg-surface-sunken); color: var(--nx-color-fg-muted);
}
.nx-badge[data-tone='accent'] { background: var(--nx-color-accent-subtle); color: var(--nx-color-accent-on-subtle); }
.nx-badge[data-tone='danger'] { background: var(--nx-color-status-danger-bg); color: var(--nx-color-status-danger-fg); }
.nx-badge[data-tone='warning'] { background: var(--nx-color-status-warning-bg); color: var(--nx-color-status-warning-fg); }
.nx-badge[data-tone='success'] { background: var(--nx-color-status-success-bg); color: var(--nx-color-status-success-fg); }
.nx-badge[data-tone='info'] { background: var(--nx-color-status-info-bg); color: var(--nx-color-status-info-fg); }

.nx-avatar {
  display: inline-grid; place-items: center; flex: none; overflow: hidden;
  width: 32px; height: 32px; border-radius: var(--nx-radius-full);
  background: var(--nx-color-accent-subtle); color: var(--nx-color-accent-on-subtle);
  font: var(--nx-typography-label);
}
.nx-avatar[data-size='sm'] { width: 24px; height: 24px; font: var(--nx-typography-caption); }
.nx-avatar[data-size='lg'] { width: 48px; height: 48px; font: var(--nx-typography-title-sm); }
.nx-avatar[data-size='xl'] { width: 96px; height: 96px; font: var(--nx-typography-headline); }
.nx-avatar__image { width: 100%; height: 100%; object-fit: cover; }

.nx-alert {
  display: grid; grid-template-columns: auto 1fr; gap: var(--nx-space-100) var(--nx-space-300);
  padding: var(--nx-space-300) var(--nx-space-400);
  border: var(--nx-border-width-thin) solid var(--nx-color-status-info-border);
  border-radius: var(--nx-radius-md);
  background: var(--nx-color-status-info-bg); color: var(--nx-color-status-info-fg);
}
.nx-alert[data-tone='danger'] { border-color: var(--nx-color-status-danger-border); background: var(--nx-color-status-danger-bg); color: var(--nx-color-status-danger-fg); }
.nx-alert[data-tone='warning'] { border-color: var(--nx-color-status-warning-border); background: var(--nx-color-status-warning-bg); color: var(--nx-color-status-warning-fg); }
.nx-alert[data-tone='success'] { border-color: var(--nx-color-status-success-border); background: var(--nx-color-status-success-bg); color: var(--nx-color-status-success-fg); }
.nx-alert__icon { width: var(--nx-size-icon-md); height: var(--nx-size-icon-md); }
.nx-alert__heading { margin: 0; font: var(--nx-typography-label); }
.nx-alert__body { grid-column: 2; font: var(--nx-typography-body-sm); }

.nx-empty-state {
  display: grid; justify-items: center; gap: var(--nx-space-300);
  padding: var(--nx-space-1200) var(--nx-space-600);
  text-align: center; color: var(--nx-color-fg-muted);
}
.nx-empty-state__icon { width: 48px; height: 48px; color: var(--nx-color-fg-subtle); }
.nx-empty-state__heading { margin: 0; font: var(--nx-typography-title); color: var(--nx-color-fg-default); }
.nx-empty-state__description { margin: 0; max-width: 420px; }
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
