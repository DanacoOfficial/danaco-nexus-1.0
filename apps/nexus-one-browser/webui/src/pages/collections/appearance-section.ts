// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/collections/appearance-section.ts
// Responsibility:   Implements appearance-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement } from 'lit';
import type { BrowserBridge, DarkVariant } from '../../browser-bridge.js';
import { t, type StringKey } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { setThemeVariant } from '../../theme.js';
import { surfaceHead } from '../../ui/surface.js';
import './appearance.css';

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
      setThemeVariant(this.variant);
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }

  protected override render() {
    return html`<section
      class="surface"
      id="settings-appearance"
      aria-labelledby="appearance-title"
    >
      ${surfaceHead('appearance', 'appearance-title', t('appearanceTitle'), t('appearanceLead'))}
      <div role="radiogroup" aria-labelledby="appearance-title" class="appearance-options">
        ${VARIANTS.map(
          ({ value, label }) =>
            html`<label class="appearance-option"
              ><input
                class="appearance-option__input"
                type="radio"
                name="dark-variant"
                .checked=${this.variant === value}
                ?disabled=${this.variant === undefined}
                @change=${() => void this.choose(value)}
              />
              <span class="appearance-option__swatch" data-nx-theme=${value} aria-hidden="true">
                <span class="appearance-option__bar"></span>
                <span class="appearance-option__card"></span>
                <span class="appearance-option__dot"></span>
              </span>
              <span class="appearance-option__name">${t(label)}</span></label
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
