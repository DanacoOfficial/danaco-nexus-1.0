// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-lit/src/shared.ts
// Responsibility:   Implements shared.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { componentCss } from '@nexus/styles';
import { css, unsafeCSS } from 'lit';

/**
 * One constructable stylesheet shared by every component: Lit caches the CSSResult, so all
 * shadow roots adopt the same CSSStyleSheet instead of parsing a copy each.
 */
export const componentStyles = [
  unsafeCSS(componentCss),
  // The host box is removed from layout so the rendered markup lays out exactly like the React
  // implementation, which renders the same elements without a wrapper.
  css`
    :host {
      display: contents;
    }
    :host([hidden]) {
      display: none !important;
    }
  `,
];

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
