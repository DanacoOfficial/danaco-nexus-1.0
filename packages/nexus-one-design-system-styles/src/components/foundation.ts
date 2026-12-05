// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/components/foundation.ts
// Responsibility:   Implements foundation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Rules every component needs even inside a shadow root, where document-level resets and
 * focus styles from baseCss do not apply.
 */
export const foundationCss = `
:where([class^='nx-'], [class*=' nx-']),
:where([class^='nx-'], [class*=' nx-'])::before,
:where([class^='nx-'], [class*=' nx-'])::after { box-sizing: border-box; }
:where(.nx-button, .nx-icon-button, .nx-menu__item, .nx-tabs__tab, .nx-checkbox__input, .nx-switch__input, .nx-card[data-interactive]):focus-visible {
  outline: var(--nx-size-focus-ring) solid var(--nx-color-border-focus);
  outline-offset: var(--nx-size-focus-offset);
}
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
