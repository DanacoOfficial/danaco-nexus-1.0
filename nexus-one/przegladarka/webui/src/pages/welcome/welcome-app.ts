import { html, LitElement } from 'lit';
import { BridgeError, type BrowserBridge, type ProfileKind } from '../../browser-bridge.js';
import { brandMark } from '../../brand-mark.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { defineDefaultBrowserSection } from '../settings/default-browser-section.js';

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
    kind: { state: true },
    locked: { state: true },
    failed: { state: true },
  };

  declare signedIn: boolean | undefined;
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

  protected override render() {
    return html`<div class="ambient" aria-hidden="true">
        <span class="ambient__blob ambient__blob--1"></span>
        <span class="ambient__blob ambient__blob--2"></span>
        <span class="ambient__blob ambient__blob--3"></span>
      </div>
      <main class="welcome">
        <div class="welcome__hero">
          ${brandMark('welcome', true)}
          <h1>${t('welcomeTitle')}</h1>
          <p class="welcome__intro">${t('welcomeIntro')}</p>
        </div>
        <section class="panel" aria-labelledby="welcome-account">
          <h2 class="panel__title" id="welcome-account">${t('welcomeAccount')}</h2>
          ${
            this.signedIn
              ? html`<p>${t('welcomeSignedIn')}</p>`
              : html`<p class="panel__muted">${t('welcomeAccountHint')}</p>
                  <nx-button variant="primary" @click=${() => void this.bridge.startSignIn()}
                    >${t('signIn')}</nx-button
                  >`
          }
        </section>
        <fieldset class="panel" ?disabled=${this.locked || this.kind === undefined}>
          <legend class="panel__title">${t('welcomeProfile')}</legend>
          ${KINDS.map(
            ({ kind, label }) =>
              html`<label class="choice">
                <input
                  type="radio"
                  name="kind"
                  value=${kind}
                  .checked=${this.kind === kind}
                  @change=${() => void this.choose(kind)}
                />
                ${label()}
              </label>`,
          )}
          ${this.locked ? html`<p class="panel__muted">${t('welcomeProfileLocked')}</p>` : ''}
          ${this.failed ? html`<nx-alert tone="danger">${t('errorTitle')}</nx-alert>` : ''}
        </fieldset>
        <nexus-default-browser-section></nexus-default-browser-section>
        <nx-button variant="primary" @click=${() => this.start()}>${t('welcomeStart')}</nx-button>
      </main>`;
  }
}

export function defineWelcomeApp(): void {
  defineDefaultBrowserSection();
  defineElement('nexus-welcome-app', NexusWelcomeApp);
}
