// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/settings/layout-section.ts
// Responsibility:   Implements layout-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement } from 'lit';
import type { BrowserBridge, Layout } from '../../browser-bridge.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { surfaceHead } from '../../ui/surface.js';
import '../../ui/segmented.css';

/**
 * Window layout (ADR-0042): side of the module bar and the assistant panel, the module bar itself
 * and whether the new tab conversation stays collapsed.
 */
export class NexusLayoutSection extends LitElement {
  static override properties = {
    layout: { state: true },
    failed: { state: true },
  };

  declare layout: Layout | undefined;
  declare failed: boolean;

  bridge: BrowserBridge = pageBridge();

  constructor() {
    super();
    this.failed = false;
  }

  protected override createRenderRoot() {
    return this;
  }

  override connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  async load() {
    try {
      this.layout = await this.bridge.getLayout();
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }

  async change(changes: Partial<Layout>) {
    try {
      this.layout = await this.bridge.setLayout(changes);
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }

  protected override render() {
    const layout = this.layout;
    return html`<section class="surface" id="settings-layout" aria-labelledby="layout-title">
      ${surfaceHead('layout', 'layout-title', t('settingsLayout'))}
      <div class="surface__row">
        <span class="surface__label" id="layout-side">${t('settingsSide')}</span>
        <div class="segmented" role="radiogroup" aria-labelledby="layout-side">
          ${([true, false] as const).map(
            (right) =>
              html`<label class="segmented__option"
                ><input
                  class="segmented__input"
                  type="radio"
                  name="side"
                  ?disabled=${!layout}
                  .checked=${layout?.sidePanelRight === right}
                  @change=${() => void this.change({ sidePanelRight: right })}
                /><span class="segmented__label"
                  >${t(right ? 'settingsSideRight' : 'settingsSideLeft')}</span
                ></label
              >`,
          )}
        </div>
      </div>
      <div class="surface__row">
        <nx-switch
          .checked=${layout?.railVisible ?? false}
          ?disabled=${!layout}
          @nx-change=${(e: CustomEvent<{ checked: boolean }>) =>
            void this.change({ railVisible: e.detail.checked })}
          >${t('settingsRailVisible')}</nx-switch
        >
      </div>
      <div class="surface__row">
        <nx-switch
          .checked=${layout?.conversationCollapsed ?? false}
          ?disabled=${!layout}
          @nx-change=${(e: CustomEvent<{ checked: boolean }>) =>
            void this.change({ conversationCollapsed: e.detail.checked })}
          >${t('settingsConversationCollapsed')}</nx-switch
        >
      </div>
      ${this.failed ? html`<nx-alert tone="danger" heading=${t('errorTitle')}></nx-alert>` : ''}
    </section>`;
  }
}

export function defineLayoutSection(): void {
  defineElement('nexus-layout-section', NexusLayoutSection);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
