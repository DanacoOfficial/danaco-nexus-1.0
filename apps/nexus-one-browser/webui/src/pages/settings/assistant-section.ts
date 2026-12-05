// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/settings/assistant-section.ts
// Responsibility:   Implements assistant-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement } from 'lit';
import type { BrowserBridge } from '../../browser-bridge.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { surfaceHead } from '../../ui/surface.js';

/**
 * What the browser leaves to Nexus about the assistant: models and conversations belong to the
 * account (ADR-0043), so this section explains them and leads to the Nexus app.
 */
export class NexusAssistantSection extends LitElement {
  static override properties = {
    issuer: { state: true },
  };

  declare issuer: string | undefined;

  bridge: BrowserBridge = pageBridge();

  protected override createRenderRoot() {
    return this;
  }

  override connectedCallback() {
    super.connectedCallback();
    void this.bridge.getServiceConfig().then((config) => (this.issuer = config.issuer));
  }

  protected override render() {
    return html`<section
      class="surface"
      id="settings-assistant"
      aria-labelledby="assistant-section-title"
    >
      ${surfaceHead(
        'assistant',
        'assistant-section-title',
        t('settingsAssistant'),
        t('settingsAssistantLead'),
      )}
      <div class="surface__row">
        <span class="surface__label">
          <span>${t('settingsModels')}</span>
          <span class="surface__note">${t('settingsModelsNote')}</span>
        </span>
      </div>
      <div class="surface__row">
        <span class="surface__label">
          <span>${t('settingsConversations')}</span>
          <span class="surface__note">${t('settingsConversationsNote')}</span>
        </span>
        <nx-button
          ?disabled=${!this.issuer}
          @click=${() => void this.bridge.openUrl(this.issuer ?? '')}
          >${t('settingsOpenNexus')}</nx-button
        >
      </div>
    </section>`;
  }
}

export function defineAssistantSection(): void {
  defineElement('nexus-assistant-section', NexusAssistantSection);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
