// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-lit/src/define.ts
// Responsibility:   Implements define.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { NxButton, NxIconButton } from './components/button.js';
import {
  NxAlert,
  NxAvatar,
  NxBadge,
  NxCard,
  NxEmptyState,
  NxProgress,
  NxSpinner,
} from './components/display.js';
import { NxCheckbox, NxSelect, NxSwitch, NxTextField } from './components/fields.js';
import { NxTabs } from './components/navigation.js';
import { NxDialog, NxMenu, NxToast, NxTooltip } from './components/overlays.js';

export const componentTags = {
  'nx-alert': NxAlert,
  'nx-avatar': NxAvatar,
  'nx-badge': NxBadge,
  'nx-button': NxButton,
  'nx-card': NxCard,
  'nx-checkbox': NxCheckbox,
  'nx-dialog': NxDialog,
  'nx-empty-state': NxEmptyState,
  'nx-icon-button': NxIconButton,
  'nx-menu': NxMenu,
  'nx-progress': NxProgress,
  'nx-select': NxSelect,
  'nx-spinner': NxSpinner,
  'nx-switch': NxSwitch,
  'nx-tabs': NxTabs,
  'nx-text-field': NxTextField,
  'nx-toast': NxToast,
  'nx-tooltip': NxTooltip,
} as const;

/** Registers every component; safe to call more than once (for example from several WebUI entry points). */
export function defineComponents(registry: CustomElementRegistry = customElements): void {
  for (const [tag, constructor] of Object.entries(componentTags)) {
    if (!registry.get(tag)) registry.define(tag, constructor);
  }
}

defineComponents();

declare global {
  interface HTMLElementTagNameMap {
    'nx-alert': NxAlert;
    'nx-avatar': NxAvatar;
    'nx-badge': NxBadge;
    'nx-button': NxButton;
    'nx-card': NxCard;
    'nx-checkbox': NxCheckbox;
    'nx-dialog': NxDialog;
    'nx-empty-state': NxEmptyState;
    'nx-icon-button': NxIconButton;
    'nx-menu': NxMenu;
    'nx-progress': NxProgress;
    'nx-select': NxSelect;
    'nx-spinner': NxSpinner;
    'nx-switch': NxSwitch;
    'nx-tabs': NxTabs;
    'nx-text-field': NxTextField;
    'nx-toast': NxToast;
    'nx-tooltip': NxTooltip;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
