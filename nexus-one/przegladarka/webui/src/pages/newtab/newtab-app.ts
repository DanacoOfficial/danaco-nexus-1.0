import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, Collection, TopSite, Workspace } from '../../browser-bridge.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';

/**
 * New tab page (ADR-0030): search with the default engine, most visited sites, workspaces and
 * recent collections. Each block loads on its own so one failing source does not blank the page.
 */
export class NexusNewTabApp extends LitElement {
  static override properties = {
    query: { state: true },
    sites: { state: true },
    workspaces: { state: true },
    collections: { state: true },
  };

  declare query: string;
  declare sites: TopSite[] | undefined;
  declare workspaces: Workspace[] | undefined;
  declare collections: Collection[] | undefined;

  bridge: BrowserBridge = pageBridge();

  constructor() {
    super();
    this.query = '';
  }

  protected override createRenderRoot() {
    return this;
  }

  override connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  async load() {
    const [sites, workspaces, collections] = await Promise.allSettled([
      this.bridge.topSites(),
      this.bridge.listWorkspaces(),
      this.bridge.listCollections(),
    ]);
    this.sites = sites.status === 'fulfilled' ? sites.value : [];
    this.workspaces = workspaces.status === 'fulfilled' ? workspaces.value : [];
    this.collections = collections.status === 'fulfilled' ? collections.value : [];
  }

  search(event?: Event) {
    event?.preventDefault();
    const text = this.query.trim();
    if (!text) return Promise.resolve();
    return this.bridge.search(text);
  }

  private renderSites() {
    if (!this.sites?.length) return nothing;
    return html`<nav aria-label=${t('newtabShortcuts')} class="tiles">
      ${this.sites.map(
        (site) =>
          html`<button class="tile" @click=${() => void this.bridge.openUrl(site.url)}>
            <span class="tile__title">${site.title || new URL(site.url).hostname}</span>
          </button>`,
      )}
    </nav>`;
  }

  private renderWorkspaces() {
    if (!this.workspaces?.length) return nothing;
    return html`<section class="panel" aria-labelledby="newtab-workspaces">
      <h2 class="panel__title" id="newtab-workspaces">${t('workspacesTitle')}</h2>
      <div class="panel__actions">
        ${this.workspaces.map(
          (workspace) =>
            html`<nx-button size="sm" @click=${() => void this.bridge.openWorkspace(workspace.id)}
              >${workspace.name}</nx-button
            >`,
        )}
      </div>
    </section>`;
  }

  private renderCollections() {
    const recent = (this.collections ?? []).filter((c) => c.items.length).slice(0, 4);
    if (!recent.length) return nothing;
    return html`<section class="panel" aria-labelledby="newtab-collections">
      <h2 class="panel__title" id="newtab-collections">${t('collectionsTitle')}</h2>
      ${recent.map(
        (collection) =>
          html`<nx-card heading=${collection.name}>
            <p class="panel__muted">${t('collectionsItems', collection.items.length)}</p>
          </nx-card>`,
      )}
    </section>`;
  }

  protected override render() {
    return html`<main class="newtab">
      <h1 class="visually-hidden">${t('newtabTitle')}</h1>
      <form class="newtab__search" role="search" @submit=${(e: Event) => void this.search(e)}>
        <nx-text-field
          label=${t('newtabSearch')}
          .value=${this.query}
          @nx-input=${(e: CustomEvent<{ value: string }>) => (this.query = e.detail.value)}
        ></nx-text-field>
        <nx-button
          variant="primary"
          type="submit"
          ?disabled=${!this.query.trim()}
          @click=${(e: Event) => void this.search(e)}
          >${t('newtabSearchButton')}</nx-button
        >
      </form>
      ${
        this.sites === undefined
          ? html`<nx-spinner label=${t('loading')}></nx-spinner>`
          : [this.renderSites(), this.renderWorkspaces(), this.renderCollections()]
      }
    </main>`;
  }
}

export function defineNewTabApp(): void {
  defineElement('nexus-newtab-app', NexusNewTabApp);
}
