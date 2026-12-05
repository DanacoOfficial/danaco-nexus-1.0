// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/settings/version-section.ts
// Responsibility:   Implements version-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement } from 'lit';
import type { BrowserBridge, ServiceConfig } from '../../browser-bridge.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { surfaceHead } from '../../ui/surface.js';

/** Version of the browser and how it is updated: by the system's packages or by its own updater. */
export class NexusVersionSection extends LitElement {
  static override properties = {
    config: { state: true },
  };

  declare config: ServiceConfig | undefined;

  bridge: BrowserBridge = pageBridge();
  /** Leaves the page; replaced in tests. */
  navigate = (url: string) => location.assign(url);

  protected override createRenderRoot() {
    return this;
  }

  override connectedCallback() {
    super.connectedCallback();
    void this.bridge.getServiceConfig().then((config) => (this.config = config));
  }

  protected override render() {
    const automatic = this.config?.updates === 'updater';
    return html`<section class="surface" id="settings-version" aria-labelledby="version-title">
      ${surfaceHead('version', 'version-title', t('settingsVersion'))}
      <div class="surface__row">
        <span class="surface__label">
          <span class="surface__note">${t('settingsVersionNumber')}</span>
          <span class="surface__figure">${this.config?.version ?? ''}</span>
        </span>
      </div>
      <div class="surface__row">
        <span class="surface__label"
          >${automatic ? t('settingsUpdatesAutomatic') : t('settingsUpdatesPackages')}</span
        >
        <nx-button ?disabled=${!this.config} @click=${() => this.navigate('chrome://help/')}
          >${automatic ? t('settingsUpdatesCheck') : t('settingsAbout')}</nx-button
        >
      </div>
    </section>`;
  }
}

export function defineVersionSection(): void {
  defineElement('nexus-version-section', NexusVersionSection);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
