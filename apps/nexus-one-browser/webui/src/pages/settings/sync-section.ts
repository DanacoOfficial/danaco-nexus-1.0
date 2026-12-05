// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/settings/sync-section.ts
// Responsibility:   Implements sync-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement } from 'lit';
import type { BrowserBridge, SyncStatus } from '../../browser-bridge.js';
import { t, type StringKey } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { pill, surfaceHead, type PillTone } from '../../ui/surface.js';

const STATES: Record<SyncStatus, { label: StringKey; tone: PillTone }> = {
  off: { label: 'syncOff', tone: 'neutral' },
  starting: { label: 'syncStarting', tone: 'info' },
  active: { label: 'syncActive', tone: 'ok' },
  paused: { label: 'syncPaused', tone: 'warn' },
  error: { label: 'syncError', tone: 'danger' },
};

/** State of Chromium Sync with the Nexus account and the way to the browser's sync settings. */
export class NexusSyncSection extends LitElement {
  static override properties = {
    signedIn: { state: true },
    status: { state: true },
  };

  declare signedIn: boolean | undefined;
  declare status: SyncStatus | undefined;

  bridge: BrowserBridge = pageBridge();
  /** Leaves the page; replaced in tests. */
  navigate = (url: string) => location.assign(url);

  protected override createRenderRoot() {
    return this;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.bridge.onAccountChanged(() => void this.load());
    void this.load();
  }

  async load() {
    const [config, status] = await Promise.allSettled([
      this.bridge.getServiceConfig(),
      this.bridge.getSyncStatus(),
    ]);
    this.signedIn = config.status === 'fulfilled' && config.value.signedIn;
    this.status = status.status === 'fulfilled' ? status.value : 'off';
  }

  private renderBody() {
    if (this.signedIn === undefined) return html`<nx-spinner label=${t('loading')}></nx-spinner>`;
    if (!this.signedIn) {
      return html`<div class="surface__row">
        <span class="surface__label">${t('syncSignedOut')}</span>
        <nx-button variant="primary" @click=${() => void this.bridge.startSignIn()}
          >${t('signIn')}</nx-button
        >
      </div>`;
    }
    const state = STATES[this.status ?? 'off'];
    return html`<div class="surface__row">
        <span class="surface__label">${t('syncState')}</span>
        ${pill(state.tone, t(state.label))}
      </div>
      <div class="surface__foot">
        <nx-button @click=${() => this.navigate('chrome://settings/syncSetup')}
          >${t('syncManage')}</nx-button
        >
      </div>`;
  }

  protected override render() {
    return html`<section class="surface" id="settings-sync" aria-labelledby="sync-title">
      ${surfaceHead('sync', 'sync-title', t('syncTitle'), t('syncLead'))} ${this.renderBody()}
    </section>`;
  }
}

export function defineSyncSection(): void {
  defineElement('nexus-sync-section', NexusSyncSection);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
