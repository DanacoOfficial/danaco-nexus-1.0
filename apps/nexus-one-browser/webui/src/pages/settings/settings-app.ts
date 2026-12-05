// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/settings/settings-app.ts
// Responsibility:   Implements settings-app.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, ProfileKind, ServiceConfig } from '../../browser-bridge.js';
import { t, type StringKey } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { defineAppearanceSection } from '../collections/appearance-section.js';
import { icon, type IconName } from '../../ui/icons.js';
import { ambientBackground, pageHead } from '../../ui/page-head.js';
import { pill, surfaceHead } from '../../ui/surface.js';
import { defineAssistantSection } from './assistant-section.js';
import { defineBackupSection } from './backup-section.js';
import { defineDefaultBrowserSection } from './default-browser-section.js';
import { defineLanguageSection } from './language-section.js';
import { defineLayoutSection } from './layout-section.js';
import { definePlanSection } from './plan-section.js';
import { defineProtectionSection } from './protection-section.js';
import { defineSyncSection } from './sync-section.js';
import { defineVersionSection } from './version-section.js';
import './settings.css';

const KIND_LABELS: Record<ProfileKind, StringKey> = {
  personal: 'welcomePersonal',
  business: 'welcomeBusiness',
  family: 'welcomeFamily',
};

const SECTIONS: { id: string; icon: IconName; label: StringKey }[] = [
  { id: 'settings-account', icon: 'account', label: 'welcomeAccount' },
  { id: 'settings-profile', icon: 'workspace', label: 'settingsProfile' },
  { id: 'settings-plan', icon: 'plan', label: 'planTitle' },
  { id: 'settings-sync', icon: 'sync', label: 'syncTitle' },
  { id: 'settings-assistant', icon: 'assistant', label: 'settingsAssistant' },
  { id: 'settings-layout', icon: 'layout', label: 'settingsLayout' },
  { id: 'settings-appearance', icon: 'appearance', label: 'appearanceTitle' },
  { id: 'settings-protection', icon: 'protection', label: 'protectionTitle' },
  { id: 'settings-backup', icon: 'backup', label: 'backupTitle' },
  { id: 'settings-browser', icon: 'browser', label: 'defaultBrowserTitle' },
  { id: 'settings-language', icon: 'language', label: 'settingsLanguage' },
  { id: 'settings-version', icon: 'version', label: 'settingsVersion' },
];

/**
 * Nexus settings (F9 "Settings"): account, profile kind, plan, sync, assistant, window layout,
 * theme, protection, default browser, language and version. Everything else stays in Chromium's
 * settings, linked from here (ADR-0002).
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

  private renderAccount(config: ServiceConfig) {
    return html`<section
      class="surface"
      id="settings-account"
      aria-labelledby="settings-account-title"
    >
      ${surfaceHead('account', 'settings-account-title', t('welcomeAccount'))}
      ${
        config.signedIn
          ? html`<div class="surface__row">
              <p class="surface__label">${t('settingsSignedInAs', config.accountEmail)}</p>
              <div class="surface__actions">
                <nx-button @click=${() => void this.bridge.openUrl(`${config.issuer}/portal/account`)}
                  >${t('settingsManageAccount')}</nx-button
                >
                <nx-button variant="ghost" @click=${() => void this.signOut()}
                  >${t('settingsSignOut')}</nx-button
                >
              </div>
            </div>`
          : html`<div class="surface__row">
                <p class="surface__label">${t('welcomeAccountHint')}</p>
                <nx-button variant="primary" @click=${() => void this.bridge.startSignIn()}
                  >${t('signIn')}</nx-button
                >
              </div>
              <div class="surface__row">
                <p class="surface__label">${t('welcomeAccountNote')}</p>
                <nx-button
                  variant="ghost"
                  @click=${() => void this.bridge.openUrl(`${config.issuer}/create-account`)}
                  >${t('welcomeCreateAccount')}</nx-button
                >
              </div>`
      }
    </section>`;
  }

  private renderProfile(config: ServiceConfig, kind: ProfileKind) {
    return html`<section
      class="surface"
      id="settings-profile"
      aria-labelledby="settings-profile-title"
    >
      ${surfaceHead('workspace', 'settings-profile-title', t('settingsProfile'))}
      <div class="surface__row">
        <p class="surface__label">${t(KIND_LABELS[kind])}</p>
        ${kind === 'personal' ? nothing : pill('info', t('settingsProfile'))}
      </div>
      ${
        config.organization
          ? html`<p class="surface__note settings__managed">
              ${t('settingsManagedBy', config.organization)}
            </p>`
          : nothing
      }
      ${kind === 'personal' ? nothing : html`<p class="surface__note">${t('welcomeProfileLocked')}</p>`}
    </section>`;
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
    return html`${ambientBackground()}
      <main class="settings">
        ${pageHead('settings-mark', t('settingsTitle'), t('settingsLead'))}
        <nav class="settings-nav" aria-label=${t('settingsSections')}>
          ${SECTIONS.map(
            (section) =>
              html`<a class="settings-nav__link" href="#${section.id}"
                >${icon(section.icon)}<span>${t(section.label)}</span></a
              >`,
          )}
        </nav>
        <div class="settings-sections">
          ${this.renderAccount(this.config)} ${this.renderProfile(this.config, this.kind)}
          <nexus-plan-section></nexus-plan-section>
          <nexus-sync-section></nexus-sync-section>
          <nexus-assistant-section></nexus-assistant-section>
          <nexus-layout-section></nexus-layout-section>
          <nexus-appearance-section></nexus-appearance-section>
          <nexus-protection-section></nexus-protection-section>
          <nexus-backup-section></nexus-backup-section>
          <nexus-default-browser-section></nexus-default-browser-section>
          <nexus-language-section></nexus-language-section>
          <nexus-version-section></nexus-version-section>
          <div class="settings-more">
            <nx-button variant="ghost" @click=${() => this.navigate('chrome://settings/')}
              >${t('settingsAllBrowser')}</nx-button
            >
          </div>
        </div>
      </main>`;
  }
}

export function defineSettingsApp(): void {
  defineAppearanceSection();
  defineAssistantSection();
  defineBackupSection();
  defineLanguageSection();
  defineLayoutSection();
  definePlanSection();
  defineDefaultBrowserSection();
  defineProtectionSection();
  defineSyncSection();
  defineVersionSection();
  defineElement('nexus-settings-app', NexusSettingsApp);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
