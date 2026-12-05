// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/components/choice.ts
// Responsibility:   Implements choice.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
export const choiceCss = `
.nx-checkbox, .nx-switch {
  display: inline-flex; align-items: center; gap: var(--nx-space-200);
  font: var(--nx-typography-body); color: var(--nx-color-fg-default); cursor: pointer;
}
.nx-checkbox:has(input:disabled), .nx-switch:has(input:disabled) { opacity: var(--nx-opacity-disabled); cursor: not-allowed; }
.nx-checkbox__input {
  appearance: none; margin: 0; flex: none;
  width: 18px; height: 18px;
  border: var(--nx-border-width-thick) solid var(--nx-color-border-strong);
  border-radius: var(--nx-radius-xs);
  background: var(--nx-color-bg-surface);
  display: grid; place-content: center; cursor: inherit;
}
.nx-checkbox__input::after {
  content: ''; width: 10px; height: 6px;
  border: solid var(--nx-color-fg-on-accent); border-width: 0 0 2px 2px;
  transform: translateY(-1px) rotate(-45deg) scale(0);
  opacity: 0;
  transition: transform var(--nx-motion-duration-fast) var(--nx-motion-easing-decelerate), opacity var(--nx-motion-duration-fast) linear;
}
.nx-checkbox__input:checked, .nx-checkbox__input:indeterminate { background: var(--nx-color-accent-default); border-color: var(--nx-color-accent-default); }
.nx-checkbox__input:checked::after { transform: translateY(-1px) rotate(-45deg) scale(1); opacity: 1; }
.nx-checkbox__input:indeterminate::after { width: 10px; height: 0; border-width: 0 0 2px 0; transform: none; opacity: 1; }
.nx-switch__input {
  appearance: none; margin: 0; flex: none; position: relative;
  width: 36px; height: 20px;
  border-radius: var(--nx-radius-full);
  border: var(--nx-border-width-thick) solid var(--nx-color-border-strong);
  background: var(--nx-color-bg-surface-sunken);
  cursor: inherit;
}
.nx-switch__input::after {
  content: ''; position: absolute; top: 2px; left: 2px;
  width: 12px; height: 12px; border-radius: var(--nx-radius-full);
  background: var(--nx-color-fg-muted);
  transition: transform var(--nx-motion-duration-moderate) var(--nx-motion-easing-standard);
}
.nx-switch__input:checked { background: var(--nx-color-accent-default); border-color: var(--nx-color-accent-default); }
.nx-switch__input:checked::after { transform: translateX(16px); background: var(--nx-color-fg-on-accent); }
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
