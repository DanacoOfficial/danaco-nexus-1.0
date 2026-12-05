// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/settings/language-section.ts
// Responsibility:   Implements language-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement } from 'lit';
import { language, t } from '../../i18n.js';
import { defineElement } from '../../page.js';
import { surfaceHead } from '../../ui/surface.js';

/** Language of the interface: Nexus One follows the browser's, which is changed in its own settings. */
export class NexusLanguageSection extends LitElement {
  /** Leaves the page; replaced in tests. */
  navigate = (url: string) => location.assign(url);

  protected override createRenderRoot() {
    return this;
  }

  private languageName() {
    const name = new Intl.DisplayNames([language()], { type: 'language' }).of(language()) ?? '';
    return name.charAt(0).toLocaleUpperCase(language()) + name.slice(1);
  }

  protected override render() {
    return html`<section class="surface" id="settings-language" aria-labelledby="language-title">
      ${surfaceHead('language', 'language-title', t('settingsLanguage'), t('settingsLanguageLead'))}
      <div class="surface__row">
        <span class="surface__label">
          <span class="surface__note">${t('settingsLanguageCurrent')}</span>
          <span>${this.languageName()}</span>
        </span>
        <nx-button @click=${() => this.navigate('chrome://settings/languages')}
          >${t('settingsLanguageChange')}</nx-button
        >
      </div>
    </section>`;
  }
}

export function defineLanguageSection(): void {
  defineElement('nexus-language-section', NexusLanguageSection);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
