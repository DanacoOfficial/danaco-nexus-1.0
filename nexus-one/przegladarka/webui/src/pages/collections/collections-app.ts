import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge, Collection } from '../../browser-bridge.js';
import { t, type StringKey } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';

export const NOTES_COLLECTION = 'Notes';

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

  private renderItems(collection: Collection, kinds: ('page' | 'note')[]) {
    const items = collection.items.filter((item) => kinds.includes(item.kind));
    if (!items.length) return nothing;
    return html`<ul class="item-list">
      ${items.map(
        (item) =>
          html`<li class="item">
            <div class="item__main">
              ${
                item.kind === 'page'
                  ? html`<button
                        class="link-button item__title"
                        @click=${() => void this.bridge.openUrl(item.url)}
                      >
                        ${item.title}
                      </button>
                      <span class="item__meta">${item.url}</span>`
                  : html`<span class="item__title">${item.title}</span
                      ><span class="item__meta" style="white-space: pre-wrap">${item.text}</span>`
              }
            </div>
            <nx-button
              size="sm"
              variant="ghost"
              aria-label="${t('delete')}: ${item.title}"
              @click=${() => void this.removeItem(collection, item.id)}
              >${t('delete')}</nx-button
            >
          </li>`,
      )}
    </ul>`;
  }

  private renderNotes() {
    const withNotes = (this.collections ?? []).filter((c) =>
      c.items.some((item) => item.kind === 'note'),
    );
    return html`<section class="panel">
      <h1 class="panel__title">${t('notesTitle')}</h1>
      <form class="composer" @submit=${(e: Event) => void this.saveNote(e)}>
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
          : withNotes.length
            ? withNotes.map((collection) => this.renderItems(collection, ['note']))
            : html`<p class="panel__muted">${t('notesEmpty')}</p>`
      }
    </section>`;
  }

  protected override render() {
    if (this.mode === 'notes') return this.renderNotes();
    return html`<section class="panel">
      <h1 class="panel__title">${t('collectionsTitle')}</h1>
      <form class="composer" @submit=${(e: Event) => void this.create(e)}>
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
      ${this.error ? html`<nx-alert tone="danger" heading=${t('errorTitle')}><nx-button size="sm" @click=${() => void this.load()}>${t('retry')}</nx-button></nx-alert>` : nothing}
      ${
        this.collections === undefined
          ? this.error
            ? nothing
            : html`<nx-spinner label=${t('loading')}></nx-spinner>`
          : this.collections.length
            ? this.collections.map(
                (collection) =>
                  html`<nx-card heading=${collection.name}>
                    <p class="panel__muted">${t('collectionsItems', collection.items.length)}</p>
                    <div class="panel__actions">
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
                    ${this.renderItems(collection, ['page', 'note'])}
                  </nx-card>`,
              )
            : html`<p class="panel__muted">${t('collectionsEmpty')}</p>`
      }
    </section>`;
  }
}

export function defineCollectionsApp(): void {
  defineElement('nexus-collections-app', NexusCollectionsApp);
}
