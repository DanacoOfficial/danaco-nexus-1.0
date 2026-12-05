// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/settings/default-browser-section.ts
// Responsibility:   Implements default-browser-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, DefaultBrowserState } from '../../browser-bridge.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { icon } from '../../ui/icons.js';
import { surfaceHead } from '../../ui/surface.js';

/** Default browser status and the button that asks the system to change it (settings, welcome). */
export class NexusDefaultBrowserSection extends LitElement {
  static override properties = {
    state: { state: true },
    failed: { state: true },
  };

  declare state: DefaultBrowserState | undefined;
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
    void this.run(() => this.bridge.getDefaultBrowser());
  }

  async run(request: () => Promise<DefaultBrowserState>) {
    try {
      this.state = await request();
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }

  private status() {
    if (!this.state) return nothing;
    if (this.state.isDefault) {
      return html`<div class="surface__row">
        <p class="surface__label">${t('defaultBrowserIsDefault')}</p>
        <span class="surface__tick">${icon('check')}</span>
      </div>`;
    }
    if (!this.state.canSet) {
      return html`<p class="surface__note">${t('defaultBrowserLocked')}</p>`;
    }
    return html`<div class="surface__row">
      <p class="surface__label">${t('defaultBrowserNotDefault')}</p>
      <nx-button
        variant="primary"
        @click=${() => void this.run(() => this.bridge.makeDefaultBrowser())}
        >${t('defaultBrowserMake')}</nx-button
      >
    </div>`;
  }

  protected override render() {
    return html`<section
      class="surface"
      id="settings-browser"
      aria-labelledby="default-browser-title"
    >
      ${surfaceHead('browser', 'default-browser-title', t('defaultBrowserTitle'))} ${this.status()}
      ${this.failed ? html`<nx-alert tone="danger" heading=${t('errorTitle')}></nx-alert>` : ''}
    </section>`;
  }
}

export function defineDefaultBrowserSection(): void {
  defineElement('nexus-default-browser-section', NexusDefaultBrowserSection);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
