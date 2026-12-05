// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/welcome/welcome-app.ts
// Responsibility:   Implements welcome-app.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement, nothing } from 'lit';
import { BridgeError, type BrowserBridge, type ProfileKind } from '../../browser-bridge.js';
import { brandMark } from '../../brand-mark.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { ambientBackground } from '../../ui/page-head.js';
import { icon } from '../../ui/icons.js';
import { surfaceHead } from '../../ui/surface.js';
import { defineDefaultBrowserSection } from '../settings/default-browser-section.js';
import './welcome.css';

const KINDS: { kind: ProfileKind; label: () => string }[] = [
  { kind: 'personal', label: () => t('welcomePersonal') },
  { kind: 'business', label: () => t('welcomeBusiness') },
  { kind: 'family', label: () => t('welcomeFamily') },
];

/**
 * First-run page (F9 "Start"): Nexus account sign-in and the kind of the profile (ADR-0028).
 * The kind is chosen once, while the profile is personal; managed profiles only show it.
 */
export class NexusWelcomeApp extends LitElement {
  static override properties = {
    signedIn: { state: true },
    issuer: { state: true },
    kind: { state: true },
    locked: { state: true },
    failed: { state: true },
  };

  declare signedIn: boolean | undefined;
  declare issuer: string | undefined;
  declare kind: ProfileKind | undefined;
  declare locked: boolean;
  declare failed: boolean;

  bridge: BrowserBridge = pageBridge();
  /** Leaves the page; replaced in tests. */
  navigate = (url: string) => location.assign(url);

  constructor() {
    super();
    this.locked = false;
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
    const [config, kind] = await Promise.allSettled([
      this.bridge.getServiceConfig(),
      this.bridge.getProfileKind(),
    ]);
    this.signedIn = config.status === 'fulfilled' && config.value.signedIn;
    this.issuer = config.status === 'fulfilled' ? config.value.issuer : undefined;
    this.kind = kind.status === 'fulfilled' ? kind.value : 'personal';
    this.locked = this.kind !== 'personal';
  }

  async choose(kind: ProfileKind) {
    this.failed = false;
    try {
      this.kind = await this.bridge.setProfileKind(kind);
    } catch (error) {
      if (error instanceof BridgeError && error.code === 'profile_locked') this.locked = true;
      else this.failed = true;
    }
  }

  start() {
    this.navigate('chrome://newtab/');
  }

  /** The browser has no registration of its own: the account is created on the page of Nexus Home. */
  async createAccount() {
    if (this.issuer) await this.bridge.openUrl(`${this.issuer}/create-account`);
  }

  protected override render() {
    return html`${ambientBackground()}
      <main class="welcome">
        <header class="welcome-hero">
          ${brandMark('welcome', true)}
          <p class="welcome-hero__wordmark"><span>nexus</span> <strong>one</strong></p>
          <h1 class="welcome-hero__title">${t('welcomeTitle')}</h1>
          <p class="welcome-hero__intro">${t('welcomeIntro')}</p>
        </header>
        <section class="surface" aria-labelledby="welcome-account">
          ${surfaceHead('account', 'welcome-account', t('welcomeAccount'))}
          <div class="surface__row">
            ${
              this.signedIn
                ? html`<p class="surface__label">${t('welcomeSignedIn')}</p>
                    <span class="surface__tick">${icon('check')}</span>`
                : html`<p class="surface__label">${t('welcomeAccountHint')}</p>
                    <nx-button variant="primary" @click=${() => void this.bridge.startSignIn()}
                      >${t('signIn')}</nx-button
                    >`
            }
          </div>
          ${
            this.signedIn || this.issuer === undefined
              ? nothing
              : html`<div class="surface__row">
                  <p class="surface__label">${t('welcomeAccountNote')}</p>
                  <nx-button variant="ghost" @click=${() => void this.createAccount()}
                    >${t('welcomeCreateAccount')}</nx-button
                  >
                </div>`
          }
        </section>
        <fieldset class="surface" ?disabled=${this.locked || this.kind === undefined}>
          <legend class="visually-hidden">${t('welcomeProfile')}</legend>
          <div class="surface__head" aria-hidden="true">
            <span class="surface__icon">${icon('workspace')}</span>
            <span class="surface__title">${t('welcomeProfile')}</span>
          </div>
          <div class="welcome-kinds">
            ${KINDS.map(
              ({ kind, label }) =>
                html`<label class="welcome-kind">
                  <input
                    class="welcome-kind__input"
                    type="radio"
                    name="kind"
                    value=${kind}
                    .checked=${this.kind === kind}
                    @change=${() => void this.choose(kind)}
                  />
                  <span class="welcome-kind__text">${label()}</span>
                </label>`,
            )}
          </div>
          ${this.locked ? html`<p class="surface__note">${t('welcomeProfileLocked')}</p>` : ''}
          ${this.failed ? html`<nx-alert tone="danger">${t('errorTitle')}</nx-alert>` : ''}
        </fieldset>
        <nexus-default-browser-section></nexus-default-browser-section>
        <div class="welcome-start">
          <nx-button variant="primary" size="lg" @click=${() => this.start()}
            >${t('welcomeStart')}</nx-button
          >
        </div>
      </main>`;
  }
}

export function defineWelcomeApp(): void {
  defineDefaultBrowserSection();
  defineElement('nexus-welcome-app', NexusWelcomeApp);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
