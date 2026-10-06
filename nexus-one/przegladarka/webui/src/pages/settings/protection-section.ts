import { html, LitElement } from 'lit';
import type { BrowserBridge, ProtectionState } from '../../browser-bridge.js';
import { language, t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';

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
    return html`<section class="panel" aria-labelledby="protection-title">
      <h2 class="panel__title" id="protection-title">${t('protectionTitle')}</h2>
      <nx-switch
        .checked=${this.state?.enabled ?? false}
        ?disabled=${!this.state}
        @nx-change=${(e: CustomEvent<{ checked: boolean }>) =>
          void this.run(() => this.bridge.setProtection(e.detail.checked))}
        >${t('protectionEnabled')}</nx-switch
      >
      <p class="panel__muted">${this.status()}</p>
      <nx-switch
        .checked=${this.state?.google ?? false}
        ?disabled=${!this.state?.googleAvailable}
        @nx-change=${(e: CustomEvent<{ checked: boolean }>) =>
          void this.run(() => this.bridge.setGoogleSafeBrowsing(e.detail.checked))}
        >${t('protectionGoogle')}</nx-switch
      >
      <p class="panel__muted">
        ${this.state?.googleAvailable ? t('protectionGoogleHint') : t('protectionGoogleUnavailable')}
      </p>
      ${this.failed ? html`<nx-alert tone="danger" heading=${t('errorTitle')}></nx-alert>` : ''}
    </section>`;
  }
}

export function defineProtectionSection(): void {
  defineElement('nexus-protection-section', NexusProtectionSection);
}
