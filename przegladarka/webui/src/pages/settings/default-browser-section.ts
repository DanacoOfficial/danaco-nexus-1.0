import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, DefaultBrowserState } from '../../browser-bridge.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';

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
    if (this.state.isDefault) return html`<p>${t('defaultBrowserIsDefault')}</p>`;
    if (!this.state.canSet) return html`<p class="panel__muted">${t('defaultBrowserLocked')}</p>`;
    return html`<p class="panel__muted">${t('defaultBrowserNotDefault')}</p>
      <nx-button
        variant="primary"
        @click=${() => void this.run(() => this.bridge.makeDefaultBrowser())}
        >${t('defaultBrowserMake')}</nx-button
      >`;
  }

  protected override render() {
    return html`<section class="panel" aria-labelledby="default-browser-title">
      <h2 class="panel__title" id="default-browser-title">${t('defaultBrowserTitle')}</h2>
      ${this.status()}
      ${this.failed ? html`<nx-alert tone="danger" heading=${t('errorTitle')}></nx-alert>` : ''}
    </section>`;
  }
}

export function defineDefaultBrowserSection(): void {
  defineElement('nexus-default-browser-section', NexusDefaultBrowserSection);
}
