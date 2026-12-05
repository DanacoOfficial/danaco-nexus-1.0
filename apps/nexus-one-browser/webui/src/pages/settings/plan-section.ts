// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/settings/plan-section.ts
// Responsibility:   Implements plan-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge } from '../../browser-bridge.js';
import {
  EntitlementsWatcher,
  planName,
  type Entitlements,
  type EntitlementsState,
} from '../../entitlements.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { pill, surfaceHead } from '../../ui/surface.js';

/**
 * Plan and credits of the Nexus account (PRD AC-08, ADR-0043): read at start and every 15 minutes.
 * An account without a paid plan sees why the assistant and Cloud stay closed and where to buy one.
 */
export class NexusPlanSection extends LitElement {
  static override properties = {
    state: { state: true },
    issuer: { state: true },
  };

  declare state: EntitlementsState | undefined;
  declare issuer: string | undefined;

  bridge: BrowserBridge = pageBridge();
  fetchImpl: typeof fetch = (...args) => globalThis.fetch(...args);
  private watcher: EntitlementsWatcher | undefined;

  protected override createRenderRoot() {
    return this;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.watcher = new EntitlementsWatcher(
      this.bridge,
      (state) => (this.state = state),
      (...args) => this.fetchImpl(...args),
    );
    this.watcher.start();
    void this.bridge.getServiceConfig().then((config) => (this.issuer = config.issuer));
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.watcher?.stop();
  }

  private open(url: string) {
    void this.bridge.openUrl(url);
  }

  private service(label: string, included: boolean) {
    return html`<div class="surface__row">
      <span class="surface__label">${label}</span>
      ${pill(included ? 'ok' : 'neutral', t(included ? 'planIncluded' : 'planNotIncluded'))}
    </div>`;
  }

  private renderReady(value: Entitlements) {
    if (!value.aktywny) {
      return html`<div class="surface__row">
          <span class="surface__label">
            <span>${t('planName')}</span>
            <span class="surface__note">${t('planNoneHint')}</span>
          </span>
          ${pill('warn', t('planNone'))}
        </div>
        <div class="surface__foot">
          <nx-button variant="primary" @click=${() => this.open(value.zakup_url)}
            >${t('planBuy')}</nx-button
          >
        </div>`;
    }
    return html`<div class="surface__row">
        <span class="surface__label">
          <span class="surface__note">${t('planName')}</span>
          <span class="surface__figure">${planName(value.plan ?? '')}</span>
        </span>
        ${pill('ok', t('planActive'))}
      </div>
      ${
        value.kredyty === null
          ? nothing
          : html`<div class="surface__row">
              <span class="surface__label">
                <span class="surface__note">${t('planCredits')}</span>
                <span class="surface__figure"
                  >${value.kredyty.toLocaleString(document.documentElement.lang || undefined)}</span
                >
              </span>
            </div>`
      }
      ${this.service(t('assistantTitle'), value.asystent)}
      ${this.service(t('cloudTitle'), value.chmura)}
      <div class="surface__foot">
        <nx-button
          @click=${() => this.open(`${this.issuer ?? ''}/portal/account`)}
          ?disabled=${!this.issuer}
          >${t('planManage')}</nx-button
        >
      </div>`;
  }

  private renderBody() {
    const state = this.state;
    if (!state) return html`<nx-spinner label=${t('loading')}></nx-spinner>`;
    switch (state.kind) {
      case 'signed-out':
        return html`<div class="surface__row">
          <span class="surface__label">${t('signedOut')}</span>
          <nx-button variant="primary" @click=${() => void this.bridge.startSignIn()}
            >${t('signIn')}</nx-button
          >
        </div>`;
      case 'unavailable':
        return html`<nx-alert tone="danger" heading=${t('planUnavailable')}
          ><nx-button size="sm" @click=${() => void this.watcher?.refresh()}
            >${t('retry')}</nx-button
          ></nx-alert
        >`;
      case 'ready':
        return this.renderReady(state.value);
    }
  }

  protected override render() {
    return html`<section class="surface" id="settings-plan" aria-labelledby="plan-title">
      ${surfaceHead('plan', 'plan-title', t('planTitle'), t('planLead'))} ${this.renderBody()}
    </section>`;
  }
}

export function definePlanSection(): void {
  defineElement('nexus-plan-section', NexusPlanSection);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
