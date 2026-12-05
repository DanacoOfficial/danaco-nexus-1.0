// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/settings/protection-section.ts
// Responsibility:   Implements protection-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, ProtectionState } from '../../browser-bridge.js';
import { language, t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { pill, surfaceHead } from '../../ui/surface.js';

/** Protection against dangerous sites from open threat lists (ADR-0044). */
export class NexusProtectionSection extends LitElement {
  static override properties = {
    state: { state: true },
    failed: { state: true },
  };

  declare state: ProtectionState | undefined;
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
    void this.run(() => this.bridge.getProtection());
  }

  async run(request: () => Promise<ProtectionState>) {
    try {
      this.state = await request();
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }

  private status() {
    if (!this.state) return '';
    if (!this.state.updated) return t('protectionPending');
    const lang = language();
    return t(
      'protectionStatus',
      this.state.hosts.toLocaleString(lang),
      new Date(this.state.updated).toLocaleDateString(lang),
    );
  }

  protected override render() {
    return html`<section
      class="surface"
      id="settings-protection"
      aria-labelledby="protection-title"
    >
      ${surfaceHead('protection', 'protection-title', t('protectionTitle'))}
      <div class="surface__row">
        <nx-switch
          .checked=${this.state?.enabled ?? false}
          ?disabled=${!this.state}
          @nx-change=${(e: CustomEvent<{ checked: boolean }>) =>
            void this.run(() => this.bridge.setProtection(e.detail.checked))}
          >${t('protectionEnabled')}</nx-switch
        >
        ${this.state?.enabled && this.state.updated ? pill('ok', t('protectionActive')) : nothing}
      </div>
      <p class="surface__note">${this.status()}</p>
      <div class="surface__row">
        <span class="surface__label">
          <nx-switch
            .checked=${this.state?.google ?? false}
            ?disabled=${!this.state?.googleAvailable}
            @nx-change=${(e: CustomEvent<{ checked: boolean }>) =>
              void this.run(() => this.bridge.setGoogleSafeBrowsing(e.detail.checked))}
            >${t('protectionGoogle')}</nx-switch
          >
          <span class="surface__note"
            >${this.state?.googleAvailable ? t('protectionGoogleHint') : t('protectionGoogleUnavailable')}</span
          >
        </span>
      </div>
      ${this.failed ? html`<nx-alert tone="danger" heading=${t('errorTitle')}></nx-alert>` : ''}
    </section>`;
  }
}

export function defineProtectionSection(): void {
  defineElement('nexus-protection-section', NexusProtectionSection);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
