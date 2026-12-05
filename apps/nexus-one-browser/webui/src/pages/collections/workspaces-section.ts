// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/collections/workspaces-section.ts
// Responsibility:   Implements workspaces-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, Workspace } from '../../browser-bridge.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { icon } from '../../ui/icons.js';
import '../../ui/pane.css';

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

  private renderWorkspaces(workspaces: Workspace[]) {
    return html`<ul class="pane-list">
      ${workspaces.map(
        (workspace) =>
          html`<li class="pane-item">
            <span class="pane-card__icon" aria-hidden="true">${icon('workspace')}</span>
            <div class="pane-item__main">
              <span class="pane-item__title">${workspace.name}</span>
              <span class="pane-item__meta">${t('workspacesTabs', workspace.tabs.length)}</span>
            </div>
            <div class="pane-item__actions">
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
            </div>
          </li>`,
      )}
    </ul>`;
  }

  protected override render() {
    return html`<section class="pane pane--tail" aria-labelledby="workspaces-title">
      <h2 class="pane-group" id="workspaces-title">${t('workspacesTitle')}</h2>
      <form class="pane-card pane-form" @submit=${(e: Event) => void this.save(e)}>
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
            ? this.renderWorkspaces(this.workspaces)
            : html`<div class="pane-empty">
                <span class="pane-empty__icon">${icon('workspace')}</span>
                <p>${t('workspacesEmpty')}</p>
              </div>`
      }
    </section>`;
  }
}

export function defineWorkspacesSection(): void {
  defineElement('nexus-workspaces-section', NexusWorkspacesSection);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
