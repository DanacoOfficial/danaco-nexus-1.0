// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/protection-warning/protection-warning-app.ts
// Responsibility:   Implements protection-warning-app.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge } from '../../browser-bridge.js';
import { t, type StringKey } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { brandMark } from '../../brand-mark.js';
import { icon } from '../../ui/icons.js';
import { ambientBackground } from '../../ui/page-head.js';
import { pill } from '../../ui/surface.js';
import './protection-warning.css';

type Report = 'idle' | 'sending' | 'sent' | 'failed';

const REPORT_MESSAGES: Record<'sent' | 'failed', StringKey> = {
  sent: 'warningReported',
  failed: 'warningReportFailed',
};

/** Address of the blocked site from the page's `url` parameter; only web addresses count. */
export function blockedSite(search: string): URL | undefined {
  const raw = new URLSearchParams(search).get('url');
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Warning shown instead of a site on the open threat lists (ADR-0044): leave, open it anyway for
 * this session, or report a mistake. The browser opens the page with the blocked address in `url`.
 */
export class NexusProtectionWarningApp extends LitElement {
  static override properties = {
    report: { state: true },
    failed: { state: true },
  };

  declare report: Report;
  declare failed: boolean;

  bridge: BrowserBridge = pageBridge();
  site: URL | undefined = blockedSite(location.search);

  constructor() {
    super();
    this.report = 'idle';
    this.failed = false;
  }

  protected override createRenderRoot() {
    return this;
  }

  private async attempt(action: () => Promise<void>) {
    this.failed = false;
    try {
      await action();
    } catch {
      this.failed = true;
    }
  }

  leave() {
    return this.attempt(() => this.bridge.leaveWarning());
  }

  proceed() {
    if (!this.site) return Promise.resolve();
    const site = this.site;
    return this.attempt(() => this.bridge.proceedAnyway(site.href));
  }

  async sendReport() {
    if (!this.site || this.report === 'sending') return;
    this.report = 'sending';
    try {
      this.report = (await this.bridge.reportMistake(this.site.href)) ? 'sent' : 'failed';
    } catch {
      this.report = 'failed';
    }
  }

  private renderSite(site: URL) {
    const reported = this.report === 'sent' || this.report === 'failed' ? this.report : undefined;
    return html`<section class="protection-warning__card" role="alert">
        <span class="protection-warning__icon">${icon('warning')}</span>
        <h1 class="protection-warning__title">${t('warningTitle')}</h1>
        <p class="protection-warning__body">${t('warningBody', site.hostname)}</p>
        <p class="protection-warning__facts">
          <code class="protection-warning__host">${site.hostname}</code>
          ${pill('danger', t('warningList'))}
        </p>
        <div class="protection-warning__actions">
          <nx-button variant="primary" @click=${() => void this.leave()}
            >${t('warningBack')}</nx-button
          >
        </div>
        ${this.failed ? html`<nx-alert tone="danger" heading=${t('errorTitle')}></nx-alert>` : nothing}
      </section>
      <section class="protection-warning__more">
        <p class="protection-warning__hint">${t('warningProceedHint', site.hostname)}</p>
        <div class="protection-warning__actions">
          <nx-button variant="ghost" @click=${() => void this.proceed()}
            >${t('warningProceed')}</nx-button
          >
          <nx-button
            variant="ghost"
            ?disabled=${this.report === 'sending' || this.report === 'sent'}
            @click=${() => void this.sendReport()}
            >${t('warningReport')}</nx-button
          >
        </div>
        ${
          reported
            ? html`<p class="protection-warning__hint" role="status">
                ${t(REPORT_MESSAGES[reported])}
              </p>`
            : nothing
        }
      </section>`;
  }

  protected override render() {
    return html`${ambientBackground()}
      <main class="protection-warning">
        <div class="protection-warning__brand">
          ${brandMark('warning-mark')}
          <p class="protection-warning__wordmark"><span>nexus</span> <strong>one</strong></p>
        </div>
        ${this.site ? this.renderSite(this.site) : html`<p>${t('warningNoSite')}</p>`}
      </main>`;
  }
}

export function defineProtectionWarningApp(): void {
  defineElement('nexus-protection-warning-app', NexusProtectionWarningApp);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
