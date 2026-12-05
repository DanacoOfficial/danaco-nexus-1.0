// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-lit/src/components/navigation.ts
// Responsibility:   Implements navigation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { LitElement, html, type PropertyValues } from 'lit';
import { nextIndex, type TabItem } from '@nexus/styles';
import { componentStyles } from '../shared.js';

/**
 * Tab list (WAI-ARIA tabs pattern, automatic activation). Panels are rendered by the page and
 * linked through `panelIdPrefix`: tab `x` controls the element with id `${panelIdPrefix}x`.
 */
export class NxTabs extends LitElement {
  static override styles = componentStyles;
  static override properties = {
    tabs: { attribute: false },
    selected: { reflect: true },
    label: {},
    panelIdPrefix: { attribute: 'panel-id-prefix' },
  };

  declare tabs: TabItem[];
  declare selected: string;
  declare label: string;
  declare panelIdPrefix: string;

  constructor() {
    super();
    this.tabs = [];
    this.selected = '';
    this.label = '';
    this.panelIdPrefix = 'panel-';
  }

  private get tabButtons(): HTMLButtonElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  }

  protected override updated(changed: PropertyValues<this>) {
    if (changed.has('selected') || changed.has('tabs')) this.positionIndicator();
    this.linkPanels();
  }

  /**
   * Panels live outside this shadow root, where an aria-controls IDREF cannot reach; ARIA
   * element reflection can reference elements in ancestor tree scopes.
   */
  private linkPanels() {
    const root = this.getRootNode() as Document | ShadowRoot;
    this.tabButtons.forEach((button, index) => {
      const panel = root.getElementById(`${this.panelIdPrefix}${this.tabs[index]!.id}`);
      button.ariaControlsElements = panel ? [panel] : null;
    });
  }

  private positionIndicator() {
    const index = this.tabs.findIndex((tab) => tab.id === this.selected);
    const button = this.tabButtons[index];
    const indicator = this.renderRoot.querySelector<HTMLElement>('.nx-tabs__indicator');
    if (!button || !indicator) return;
    indicator.style.setProperty('--nx-tab-x', `${button.offsetLeft}px`);
    indicator.style.setProperty('--nx-tab-width', `${button.offsetWidth}`);
  }

  private activate(id: string, focus: boolean) {
    if (id !== this.selected) {
      this.selected = id;
      this.dispatchEvent(
        new CustomEvent('nx-change', { detail: { id }, bubbles: true, composed: true }),
      );
    }
    if (focus) {
      const index = this.tabs.findIndex((tab) => tab.id === id);
      this.tabButtons[index]?.focus();
    }
  }

  private onKeyDown(event: KeyboardEvent) {
    const current = this.tabs.findIndex((tab) => tab.id === this.selected);
    const target = nextIndex(event.key, Math.max(current, 0), this.tabs.length);
    if (target === undefined) return;
    event.preventDefault();
    this.activate(this.tabs[target]!.id, true);
  }

  override render() {
    return html`<div
      class="nx-tabs"
      role="tablist"
      aria-label=${this.label}
      @keydown=${this.onKeyDown}
    >
      ${this.tabs.map(
        (tab) =>
          html`<button
            class="nx-tabs__tab"
            role="tab"
            type="button"
            id="tab-${tab.id}"
            aria-selected=${tab.id === this.selected ? 'true' : 'false'}
            tabindex=${tab.id === this.selected ? 0 : -1}
            @click=${() => this.activate(tab.id, false)}
          >
            ${tab.label}
          </button>`,
      )}
      <span class="nx-tabs__indicator" aria-hidden="true"></span>
    </div>`;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
