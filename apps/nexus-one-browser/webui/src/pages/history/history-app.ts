// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/history/history-app.ts
// Responsibility:   Implements history-app.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, HistoryEntry } from '../../browser-bridge.js';
import { brandMark } from '../../brand-mark.js';
import { language, t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { icon } from '../../ui/icons.js';
import { hostOf, tileColour } from '../../ui/site-tile.js';
import '../../ui/pane.css';

/**
 * History side panel: browsing history of the profile with search, open and delete. Entries come
 * from the browser's history service through the bridge (ADR-0026).
 */
export class NexusHistoryApp extends LitElement {
  static override properties = {
    entries: { state: true },
    query: { state: true },
    failed: { state: true },
  };

  declare entries: HistoryEntry[] | undefined;
  declare query: string;
  declare failed: boolean;

  bridge: BrowserBridge = pageBridge();
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.query = '';
    this.failed = false;
  }

  protected override createRenderRoot() {
    return this;
  }

  override connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this.searchTimer);
  }

  async load() {
    try {
      this.entries = await this.bridge.queryHistory(this.query.trim());
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }

  search(text: string) {
    this.query = text;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.load(), 250);
  }

  async deleteEntry(entry: HistoryEntry) {
    try {
      await this.bridge.deleteHistoryUrl(entry.url);
      this.entries = (this.entries ?? []).filter((e) => e.url !== entry.url);
    } catch {
      this.failed = true;
    }
  }

  private static day(iso: string) {
    return new Date(iso).toLocaleDateString(document.documentElement.lang || undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }

  private renderList(entries: HistoryEntry[]) {
    const groups = new Map<string, HistoryEntry[]>();
    for (const entry of entries) {
      const day = NexusHistoryApp.day(entry.lastVisit);
      groups.set(day, [...(groups.get(day) ?? []), entry]);
    }
    return [...groups].map(
      ([day, items]) =>
        html`<h2 class="pane-group">${day}</h2>
          <ul class="pane-list">
            ${items.map((entry) => this.renderEntry(entry))}
          </ul>`,
    );
  }

  private renderEntry(entry: HistoryEntry) {
    const host = hostOf(entry.url);
    const time = new Date(entry.lastVisit).toLocaleTimeString(language(), {
      hour: '2-digit',
      minute: '2-digit',
    });
    return html`<li class="pane-item">
      <span class="pane-item__tile" style="--pane-tile: ${tileColour(host)}" aria-hidden="true"
        >${host.charAt(0).toUpperCase()}</span
      >
      <div class="pane-item__main">
        <button
          class="pane-link pane-item__title"
          @click=${() => void this.bridge.openUrl(entry.url)}
        >
          ${entry.title || entry.url}
        </button>
        <span class="pane-item__meta">${time} · ${host}</span>
      </div>
      <div class="pane-item__actions">
        <nx-button
          size="sm"
          variant="ghost"
          aria-label="${t('delete')}: ${entry.title || entry.url}"
          @click=${() => void this.deleteEntry(entry)}
          >${t('delete')}</nx-button
        >
      </div>
    </li>`;
  }

  protected override render() {
    return html`<section class="pane">
      <header class="pane-head">
        ${brandMark('history-mark')}
        <h1 class="pane-title">${t('historyTitle')}</h1>
      </header>
      <nx-text-field
        label=${t('historySearch')}
        .value=${this.query}
        @nx-input=${(e: CustomEvent<{ value: string }>) => this.search(e.detail.value)}
      ></nx-text-field>
      ${
        this.failed
          ? html`<nx-alert tone="danger" heading=${t('errorTitle')}
              ><nx-button size="sm" @click=${() => void this.load()}
                >${t('retry')}</nx-button
              ></nx-alert
            >`
          : nothing
      }
      ${
        this.entries === undefined
          ? this.failed
            ? nothing
            : html`<nx-spinner label=${t('loading')}></nx-spinner>`
          : this.entries.length
            ? this.renderList(this.entries)
            : html`<div class="pane-empty">
                <span class="pane-empty__icon">${icon('history')}</span>
                <p>${t('historyEmpty')}</p>
              </div>`
      }
    </section>`;
  }
}

export function defineHistoryApp(): void {
  defineElement('nexus-history-app', NexusHistoryApp);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
