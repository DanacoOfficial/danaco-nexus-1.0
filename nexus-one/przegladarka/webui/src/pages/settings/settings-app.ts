import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, ProfileKind, ServiceConfig } from '../../browser-bridge.js';
import { t, type StringKey } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { defineAppearanceSection } from '../collections/appearance-section.js';
import { defineDefaultBrowserSection } from './default-browser-section.js';
import { defineLayoutSection } from './layout-section.js';
import { defineProtectionSection } from './protection-section.js';

const KIND_LABELS: Record<ProfileKind, StringKey> = {
  personal: 'welcomePersonal',
  business: 'welcomeBusiness',
  family: 'welcomeFamily',
};

/**
 * Nexus settings (F9 "Settings"): account, profile kind, window layout, default browser and theme. Everything else stays in
 * Chromium's settings, linked from here (ADR-0002).
 */
export class NexusSettingsApp extends LitElement {
  static override properties = {
    config: { state: true },
    kind: { state: true },
    failed: { state: true },
  };

  declare config: ServiceConfig | undefined;
  declare kind: ProfileKind | undefined;
  declare failed: boolean;

  bridge: BrowserBridge = pageBridge();
  /** Leaves the page; replaced in tests. */
  navigate = (url: string) => location.assign(url);

  constructor() {
    super();
    this.failed = false;
  }

  protected override createRenderRoot() {
    return this;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.bridge.onAccountChanged(() => void this.load());
    void this.load();
  }

  async load() {
    try {
      [this.config, this.kind] = await Promise.all([
        this.bridge.getServiceConfig(),
        this.bridge.getProfileKind(),
      ]);
    } catch {
      this.failed = true;
    }
  }

  /** The browser reports the change (onAccountChanged), which reloads the page state. */
  async signOut() {
    await this.bridge.signOut();
  }

  protected override render() {
    if (this.failed) {
      return html`<nx-alert tone="danger" heading=${t('errorTitle')}>
        <nx-button size="sm" @click=${() => ((this.failed = false), void this.load())}
          >${t('retry')}</nx-button
        >
      </nx-alert>`;
    }
    if (!this.config || !this.kind) return html`<nx-spinner label=${t('loading')}></nx-spinner>`;
    return html`<main class="settings">
      <h1>${t('settingsTitle')}</h1>
      <section class="panel" aria-labelledby="settings-account">
        <h2 class="panel__title" id="settings-account">${t('welcomeAccount')}</h2>
        ${
          this.config.signedIn
            ? html`<p>${t('settingsSignedInAs', this.config.accountEmail)}</p>
                <div class="panel__actions">
                  <nx-button
                    @click=${() => void this.bridge.openUrl(`${this.config!.issuer}/portal/konto`)}
                    >${t('settingsManageAccount')}</nx-button
                  >
                  <nx-button variant="ghost" @click=${() => void this.signOut()}
                    >${t('settingsSignOut')}</nx-button
                  >
                </div>`
            : html`<p class="panel__muted">${t('welcomeAccountHint')}</p>
                <nx-button variant="primary" @click=${() => void this.bridge.startSignIn()}
                  >${t('signIn')}</nx-button
                >`
        }
      </section>
      <section class="panel" aria-labelledby="settings-profile">
        <h2 class="panel__title" id="settings-profile">${t('settingsProfile')}</h2>
        <p>${t(KIND_LABELS[this.kind])}</p>
        ${
          this.config.organization
            ? html`<p class="settings__managed">
                ${t('settingsManagedBy', this.config.organization)}
              </p>`
            : nothing
        }
        ${this.kind === 'personal' ? nothing : html`<p class="panel__muted">${t('welcomeProfileLocked')}</p>`}
      </section>
      <nexus-layout-section></nexus-layout-section>
      <nexus-protection-section></nexus-protection-section>
      <nexus-default-browser-section></nexus-default-browser-section>
      <nexus-appearance-section></nexus-appearance-section>
      <nx-button variant="ghost" @click=${() => this.navigate('chrome://settings/')}
        >${t('settingsAllBrowser')}</nx-button
      >
    </main>`;
  }
}

export function defineSettingsApp(): void {
  defineAppearanceSection();
  defineLayoutSection();
  defineDefaultBrowserSection();
  defineProtectionSection();
  defineElement('nexus-settings-app', NexusSettingsApp);
}
