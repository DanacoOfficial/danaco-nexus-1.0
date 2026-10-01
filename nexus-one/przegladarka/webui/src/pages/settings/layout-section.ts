import { html, LitElement } from 'lit';
import type { BrowserBridge, Layout } from '../../browser-bridge.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';

/**
 * Window layout (ADR-0042): side of the module bar and the assistant panel, the module bar itself
 * and whether the new tab conversation stays collapsed.
 */
export class NexusLayoutSection extends LitElement {
  static override properties = {
    layout: { state: true },
    failed: { state: true },
  };

  declare layout: Layout | undefined;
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
      this.layout = await this.bridge.getLayout();
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }

  async change(changes: Partial<Layout>) {
    try {
      this.layout = await this.bridge.setLayout(changes);
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }

  protected override render() {
    const layout = this.layout;
    return html`<section class="panel" aria-labelledby="layout-title">
      <h2 class="panel__title" id="layout-title">${t('settingsLayout')}</h2>
      <fieldset class="choice-group" ?disabled=${!layout}>
        <legend>${t('settingsSide')}</legend>
        ${([true, false] as const).map(
          (right) =>
            html`<label class="choice"
              ><input
                type="radio"
                name="side"
                .checked=${layout?.sidePanelRight === right}
                @change=${() => void this.change({ sidePanelRight: right })}
              />
              ${t(right ? 'settingsSideRight' : 'settingsSideLeft')}</label
            >`,
        )}
      </fieldset>
      <nx-switch
        .checked=${layout?.railVisible ?? false}
        ?disabled=${!layout}
        @nx-change=${(e: CustomEvent<{ checked: boolean }>) =>
          void this.change({ railVisible: e.detail.checked })}
        >${t('settingsRailVisible')}</nx-switch
      >
      <nx-switch
        .checked=${layout?.conversationCollapsed ?? false}
        ?disabled=${!layout}
        @nx-change=${(e: CustomEvent<{ checked: boolean }>) =>
          void this.change({ conversationCollapsed: e.detail.checked })}
        >${t('settingsConversationCollapsed')}</nx-switch
      >
      ${this.failed ? html`<nx-alert tone="danger" heading=${t('errorTitle')}></nx-alert>` : ''}
    </section>`;
  }
}

export function defineLayoutSection(): void {
  defineElement('nexus-layout-section', NexusLayoutSection);
}
