import { html, LitElement } from 'lit';
import type { BrowserBridge, DarkVariant } from '../../browser-bridge.js';
import { t, type StringKey } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';

const VARIANTS: { value: DarkVariant; label: StringKey }[] = [
  { value: 'dark', label: 'appearanceDark' },
  { value: 'amoled', label: 'appearanceAmoled' },
  { value: 'midnight', label: 'appearanceMidnight' },
];

/** Choice of the dark theme variant of the browser frame (Nexus theme pref). */
export class NexusAppearanceSection extends LitElement {
  static override properties = {
    variant: { state: true },
    failed: { state: true },
  };

  declare variant: DarkVariant | undefined;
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
    void this.load();
  }

  async load() {
    try {
      this.variant = await this.bridge.getDarkVariant();
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }

  async choose(variant: DarkVariant) {
    try {
      this.variant = await this.bridge.setDarkVariant(variant);
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }

  protected override render() {
    return html`<section class="panel" aria-labelledby="appearance-title">
      <h2 class="panel__title" id="appearance-title">${t('appearanceTitle')}</h2>
      <div role="radiogroup" aria-labelledby="appearance-title" class="panel__actions">
        ${VARIANTS.map(
          ({ value, label }) =>
            html`<label
              ><input
                type="radio"
                name="dark-variant"
                .checked=${this.variant === value}
                ?disabled=${this.variant === undefined}
                @change=${() => void this.choose(value)}
              />
              ${t(label)}</label
            >`,
        )}
      </div>
      ${this.failed ? html`<nx-alert tone="danger" heading=${t('errorTitle')}></nx-alert>` : ''}
    </section>`;
  }
}

export function defineAppearanceSection(): void {
  defineElement('nexus-appearance-section', NexusAppearanceSection);
}
