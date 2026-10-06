import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, Workspace } from '../../browser-bridge.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';

/**
 * Workspaces: named sets of tabs saved from the current window, synced with the account
 * (ADR-0027) and reopened in a new window.
 */
export class NexusWorkspacesSection extends LitElement {
  static override properties = {
    workspaces: { state: true },
    newName: { state: true },
    failed: { state: true },
  };

  declare workspaces: Workspace[] | undefined;
  declare newName: string;
  declare failed: boolean;

  bridge: BrowserBridge = pageBridge();

  constructor() {
    super();
    this.newName = '';
    this.failed = false;
  }

  protected override createRenderRoot() {
    return this;
  }

  override connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async attempt(action: () => Promise<void>) {
    this.failed = false;
    try {
      await action();
    } catch {
      this.failed = true;
    }
  }

  load() {
    return this.attempt(async () => {
      this.workspaces = await this.bridge.listWorkspaces();
    });
  }

  save(event?: Event) {
    event?.preventDefault();
    const name = this.newName.trim();
    if (!name) return Promise.resolve();
    return this.attempt(async () => {
      const saved = await this.bridge.saveWorkspace(name);
      const others = (this.workspaces ?? []).filter((w) => w.id !== saved.id);
      this.workspaces = [...others, saved];
      this.newName = '';
    });
  }

  open(workspace: Workspace) {
    return this.attempt(() => this.bridge.openWorkspace(workspace.id));
  }

  deleteWorkspace(workspace: Workspace) {
    return this.attempt(async () => {
      await this.bridge.deleteWorkspace(workspace.id);
      this.workspaces = (this.workspaces ?? []).filter((w) => w.id !== workspace.id);
    });
  }

  protected override render() {
    return html`<section class="panel" aria-labelledby="workspaces-title">
      <h2 class="panel__title" id="workspaces-title">${t('workspacesTitle')}</h2>
      <form class="composer" @submit=${(e: Event) => void this.save(e)}>
        <nx-text-field
          label=${t('workspacesName')}
          .value=${this.newName}
          @nx-input=${(e: CustomEvent<{ value: string }>) => (this.newName = e.detail.value)}
        ></nx-text-field>
        <nx-button
          type="submit"
          ?disabled=${!this.newName.trim()}
          @click=${(e: Event) => void this.save(e)}
          >${t('workspacesSave')}</nx-button
        >
      </form>
      ${this.failed ? html`<nx-alert tone="danger" heading=${t('errorTitle')}></nx-alert>` : nothing}
      ${
        this.workspaces === undefined
          ? nothing
          : this.workspaces.length
            ? html`<ul class="item-list">
                ${this.workspaces.map(
                  (workspace) =>
                    html`<li class="item">
                      <div class="item__main">
                        <span class="item__title">${workspace.name}</span>
                        <span class="item__meta"
                          >${t('workspacesTabs', workspace.tabs.length)}</span
                        >
                      </div>
                      <nx-button size="sm" @click=${() => void this.open(workspace)}
                        >${t('workspacesOpen')}</nx-button
                      >
                      <nx-button
                        size="sm"
                        variant="ghost"
                        aria-label="${t('delete')}: ${workspace.name}"
                        @click=${() => void this.deleteWorkspace(workspace)}
                        >${t('delete')}</nx-button
                      >
                    </li>`,
                )}
              </ul>`
            : html`<p class="panel__muted">${t('workspacesEmpty')}</p>`
      }
    </section>`;
  }
}

export function defineWorkspacesSection(): void {
  defineElement('nexus-workspaces-section', NexusWorkspacesSection);
}
