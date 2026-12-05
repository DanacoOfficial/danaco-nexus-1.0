// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/collections/collections-app.ts
// Responsibility:   Implements collections-app.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, Collection } from '../../browser-bridge.js';
import { brandMark } from '../../brand-mark.js';
import { language, t, type StringKey } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { icon } from '../../ui/icons.js';
import { hostOf, tileColour } from '../../ui/site-tile.js';
import '../../ui/pane.css';

export const NOTES_COLLECTION = 'Notes';

function noteDate(iso: string): string {
  return iso ? new Date(iso).toLocaleDateString(language(), { day: 'numeric', month: 'long' }) : '';
}

/**
 * Collections side panel: saved pages and notes kept in the profile and synced with the account
 * (ADR-0013). In "notes" mode the same element lists only notes and writes new ones into the
 * Notes collection.
 */
export class NexusCollectionsApp extends LitElement {
  static override properties = {
    mode: { reflect: true },
    collections: { state: true },
    newName: { state: true },
    draft: { state: true },
    error: { state: true },
  };

  declare mode: 'collections' | 'notes';
  declare collections: Collection[] | undefined;
  declare newName: string;
  declare draft: string;
  declare error: StringKey | undefined;

  bridge: BrowserBridge = pageBridge();

  constructor() {
    super();
    this.mode = 'collections';
    this.newName = '';
    this.draft = '';
  }

  protected override createRenderRoot() {
    return this;
  }

  override connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async attempt(action: () => Promise<void>) {
    this.error = undefined;
    try {
      await action();
    } catch {
      this.error = 'errorTitle';
    }
  }

  load() {
    return this.attempt(async () => {
      this.collections = await this.bridge.listCollections();
    });
  }

  private replace(updated: Collection) {
    this.collections = (this.collections ?? []).some((c) => c.id === updated.id)
      ? this.collections!.map((c) => (c.id === updated.id ? updated : c))
      : [...(this.collections ?? []), updated];
  }

  create(event?: Event) {
    event?.preventDefault();
    const name = this.newName.trim();
    if (!name) return Promise.resolve();
    return this.attempt(async () => {
      this.replace(await this.bridge.createCollection(name));
      this.newName = '';
    });
  }

  addPage(collection: Collection) {
    return this.attempt(async () => {
      const page = await this.bridge.getActivePageContent();
      this.replace(
        await this.bridge.addToCollection(collection.id, {
          kind: 'page',
          title: page.title || page.url,
          url: page.url,
          text: '',
        }),
      );
    });
  }

  removeItem(collection: Collection, itemId: string) {
    return this.attempt(async () => {
      this.replace(await this.bridge.removeFromCollection(collection.id, itemId));
    });
  }

  deleteCollection(collection: Collection) {
    return this.attempt(async () => {
      await this.bridge.deleteCollection(collection.id);
      this.collections = (this.collections ?? []).filter((c) => c.id !== collection.id);
    });
  }

  saveNote(event?: Event) {
    event?.preventDefault();
    const text = this.draft.trim();
    if (!text) return Promise.resolve();
    return this.attempt(async () => {
      const notes =
        (this.collections ?? []).find((c) => c.name === NOTES_COLLECTION) ??
        (await this.bridge.createCollection(NOTES_COLLECTION));
      const title = text.split('\n')[0]!.slice(0, 80);
      this.replace(
        await this.bridge.addToCollection(notes.id, { kind: 'note', title, url: '', text }),
      );
      this.draft = '';
    });
  }

  private renderItems(collection: Collection) {
    if (!collection.items.length) return nothing;
    return html`<ul class="pane-list">
      ${collection.items.map((item) => {
        const host = item.kind === 'page' ? hostOf(item.url) : '';
        return html`<li class="pane-item">
          <span
            class="pane-item__tile"
            style="--pane-tile: ${tileColour(host || item.title)}"
            aria-hidden="true"
            >${item.kind === 'page' ? host.charAt(0).toUpperCase() : icon('note')}</span
          >
          <div class="pane-item__main">
            ${
              item.kind === 'page'
                ? html`<button
                      class="pane-link pane-item__title"
                      @click=${() => void this.bridge.openUrl(item.url)}
                    >
                      ${item.title}
                    </button>
                    <span class="pane-item__meta">${host}</span>`
                : html`<span class="pane-item__title">${item.title}</span>`
            }
          </div>
          <div class="pane-item__actions">
            <nx-button
              size="sm"
              variant="ghost"
              aria-label="${t('delete')}: ${item.title}"
              @click=${() => void this.removeItem(collection, item.id)}
              >${t('delete')}</nx-button
            >
          </div>
        </li>`;
      })}
    </ul>`;
  }

  private renderNotes() {
    const notes = (this.collections ?? [])
      .flatMap((collection) =>
        collection.items
          .filter((item) => item.kind === 'note')
          .map((item) => ({ collection, item })),
      )
      .sort((a, b) => b.item.createdAt.localeCompare(a.item.createdAt));
    return html`<section class="pane">
      <header class="pane-head">
        ${brandMark('notes-mark')}
        <h1 class="pane-title">${t('notesTitle')}</h1>
      </header>
      <form class="pane-card pane-form" @submit=${(e: Event) => void this.saveNote(e)}>
        <nx-text-field
          multiline
          label=${t('notesNew')}
          .value=${this.draft}
          @nx-input=${(e: CustomEvent<{ value: string }>) => (this.draft = e.detail.value)}
        ></nx-text-field>
        <nx-button
          variant="primary"
          type="submit"
          ?disabled=${!this.draft.trim()}
          @click=${(e: Event) => void this.saveNote(e)}
          >${t('notesSave')}</nx-button
        >
      </form>
      ${this.error ? html`<nx-alert tone="danger" heading=${t('errorTitle')}></nx-alert>` : nothing}
      ${
        this.collections === undefined
          ? html`<nx-spinner label=${t('loading')}></nx-spinner>`
          : notes.length
            ? notes.map(
                ({ collection, item }) =>
                  html`<article class="pane-card">
                    <p class="pane-note">${item.text}</p>
                    <div class="pane-card__foot">
                      <span class="pane-card__meta">${noteDate(item.createdAt)}</span>
                      <nx-button
                        size="sm"
                        variant="ghost"
                        aria-label="${t('delete')}: ${item.title}"
                        @click=${() => void this.removeItem(collection, item.id)}
                        >${t('delete')}</nx-button
                      >
                    </div>
                  </article>`,
              )
            : html`<div class="pane-empty">
                <span class="pane-empty__icon">${icon('note')}</span>
                <p>${t('notesEmpty')}</p>
              </div>`
      }
    </section>`;
  }

  protected override render() {
    if (this.mode === 'notes') return this.renderNotes();
    return html`<section class="pane">
      <header class="pane-head">
        ${brandMark('collections-mark')}
        <h1 class="pane-title">${t('collectionsTitle')}</h1>
      </header>
      <form class="pane-card pane-form" @submit=${(e: Event) => void this.create(e)}>
        <nx-text-field
          label=${t('collectionsName')}
          .value=${this.newName}
          @nx-input=${(e: CustomEvent<{ value: string }>) => (this.newName = e.detail.value)}
        ></nx-text-field>
        <nx-button
          type="submit"
          ?disabled=${!this.newName.trim()}
          @click=${(e: Event) => void this.create(e)}
          >${t('collectionsNew')}</nx-button
        >
      </form>
      ${
        this.error
          ? html`<nx-alert tone="danger" heading=${t('errorTitle')}
              ><nx-button size="sm" @click=${() => void this.load()}
                >${t('retry')}</nx-button
              ></nx-alert
            >`
          : nothing
      }
      ${
        this.collections === undefined
          ? this.error
            ? nothing
            : html`<nx-spinner label=${t('loading')}></nx-spinner>`
          : this.collections.length
            ? this.collections.map(
                (collection) =>
                  html`<article class="pane-card">
                    <div class="pane-card__head">
                      <span class="pane-card__icon">${icon('collection')}</span>
                      <div class="pane-card__heading">
                        <h2 class="pane-card__title">${collection.name}</h2>
                        <span class="pane-card__meta"
                          >${t('collectionsItems', collection.items.length)}</span
                        >
                      </div>
                    </div>
                    <div class="pane-card__actions">
                      <nx-button size="sm" @click=${() => void this.addPage(collection)}
                        >${t('collectionsAddPage')}</nx-button
                      >
                      <nx-button
                        size="sm"
                        variant="ghost"
                        @click=${() => void this.deleteCollection(collection)}
                        >${t('delete')}</nx-button
                      >
                    </div>
                    ${this.renderItems(collection)}
                  </article>`,
              )
            : html`<div class="pane-empty">
                <span class="pane-empty__icon">${icon('collection')}</span>
                <p>${t('collectionsEmpty')}</p>
              </div>`
      }
    </section>`;
  }
}

export function defineCollectionsApp(): void {
  defineElement('nexus-collections-app', NexusCollectionsApp);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
