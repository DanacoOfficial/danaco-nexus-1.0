// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/components/field.ts
// Responsibility:   Implements field.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
export const fieldCss = `
.nx-field { display: grid; gap: var(--nx-space-100); min-width: 0; }
.nx-field__label { font: var(--nx-typography-label); color: var(--nx-color-fg-default); }
.nx-field__required { color: var(--nx-color-status-danger-fg); margin-inline-start: var(--nx-space-50); }
.nx-field__control {
  width: 100%;
  min-height: var(--nx-size-control-md);
  padding: var(--nx-space-150) var(--nx-space-300);
  border: var(--nx-border-width-thin) solid var(--nx-color-border-strong);
  border-radius: var(--nx-radius-md);
  background: var(--nx-color-bg-surface);
  color: var(--nx-color-fg-default);
  font: var(--nx-typography-body);
}
.nx-field__control::placeholder { color: var(--nx-color-fg-subtle); opacity: 1; }
.nx-field__control:focus-visible { outline: var(--nx-size-focus-ring) solid var(--nx-color-border-focus); outline-offset: 0; border-color: var(--nx-color-border-focus); }
.nx-field__control:disabled { opacity: var(--nx-opacity-disabled); cursor: not-allowed; }
.nx-field[data-invalid] .nx-field__control { border-color: var(--nx-color-status-danger-fg); }
.nx-field__hint { font: var(--nx-typography-caption); color: var(--nx-color-fg-muted); }
.nx-field__error { font: var(--nx-typography-caption); color: var(--nx-color-status-danger-fg); }
select.nx-field__control {
  appearance: none;
  padding-inline-end: var(--nx-space-1000);
  background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%);
  background-position: calc(100% - 18px) 50%, calc(100% - 13px) 50%;
  background-size: 5px 5px;
  background-repeat: no-repeat;
}
textarea.nx-field__control { min-height: calc(var(--nx-size-control-lg) * 2); resize: vertical; }
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
