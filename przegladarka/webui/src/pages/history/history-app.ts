import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, HistoryEntry } from '../../browser-bridge.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';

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
        html`<h2 class="panel__subtitle">${day}</h2>
          <ul class="item-list">
            ${items.map(
              (entry) =>
                html`<li class="item">
                  <div class="item__main">
                    <button
                      class="link-button item__title"
                      @click=${() => void this.bridge.openUrl(entry.url)}
                    >
                      ${entry.title || entry.url}
                    </button>
                    <span class="item__meta">${entry.url}</span>
                  </div>
                  <nx-button
                    size="sm"
                    variant="ghost"
                    aria-label="${t('delete')}: ${entry.title || entry.url}"
                    @click=${() => void this.deleteEntry(entry)}
                    >${t('delete')}</nx-button
                  >
                </li>`,
            )}
          </ul>`,
    );
  }

  protected override render() {
    return html`<section class="panel">
      <h1 class="panel__title">${t('historyTitle')}</h1>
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
            : html`<p class="panel__muted">${t('historyEmpty')}</p>`
      }
    </section>`;
  }
}

export function defineHistoryApp(): void {
  defineElement('nexus-history-app', NexusHistoryApp);
}
