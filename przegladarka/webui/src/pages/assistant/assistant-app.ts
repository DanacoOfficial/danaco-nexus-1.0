import { html, LitElement, nothing } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import type { BrowserBridge, Collection, ServiceConfig } from '../../browser-bridge.js';
import { t, type StringKey } from '../../i18n.js';
import { renderMarkdown } from '../../markdown.js';
import { defineElement, pageBridge } from '../../page.js';
import { errorKey, purchaseUrl } from '../../assistant-errors.js';
import { NexusChat } from '../../nexus-chat.js';
import { authorizedFetch } from '../../services.js';

type Task = 'summarize' | 'explain' | 'translate';

interface Turn {
  role: 'user' | 'assistant';
  text: string;
  status: 'streaming' | 'done' | 'stopped' | 'failed';
}

const NOTES_COLLECTION = 'Notes';

/**
 * Assistant side panel (PRD AI-03, AI-04, AI-05): chat and page tasks through the Nexus assistant
 * API. Nexus is a cloud application: conversations are kept on the server (ADR-0043).
 */
export class NexusAssistantApp extends LitElement {
  static override properties = {
    config: { state: true },
    turns: { state: true },
    draft: { state: true },
    error: { state: true },
    plansUrl: { state: true },
    notice: { state: true },
    incognito: { state: true },
  };

  declare config: ServiceConfig | undefined;
  declare turns: Turn[];
  declare draft: string;
  declare error: StringKey | undefined;
  declare plansUrl: string | undefined;
  declare notice: StringKey | undefined;
  /** Incognito conversation: Nexus keeps no history of it (ADR-0043). */
  declare incognito: boolean;

  bridge: BrowserBridge = pageBridge();
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis);
  private chat: NexusChat | undefined;
  private controller: AbortController | undefined;

  constructor() {
    super();
    this.turns = [];
    this.draft = '';
    this.incognito = false;
  }

  // Light DOM: design system classes and tokens apply directly.
  protected override createRenderRoot() {
    return this;
  }

  override async connectedCallback() {
    super.connectedCallback();
    // A sign-in in another tab starts a fresh conversation for that account.
    this.bridge.onAccountChanged(() => {
      void this.chat?.discard();
      this.chat = undefined;
      this.error = undefined;
      void this.loadConfig();
    });
    await this.loadConfig();
  }

  async loadConfig() {
    try {
      this.config = await this.bridge.getServiceConfig();
      if (this.config.incognito) this.incognito = true;
    } catch {
      this.error = 'errorTitle';
    }
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.controller?.abort();
    void this.chat?.discard();
  }

  /** Switches between a kept and an incognito conversation; either starts afresh. */
  setIncognito(on: boolean) {
    if (this.config?.incognito || on === this.incognito) return;
    this.controller?.abort();
    void this.chat?.discard();
    this.chat = undefined;
    this.turns = [];
    this.incognito = on;
  }

  private get streaming() {
    return this.turns.at(-1)?.status === 'streaming';
  }

  private patchLast(last: Partial<Turn>) {
    const turns = [...this.turns];
    turns[turns.length - 1] = { ...turns[turns.length - 1]!, ...last };
    this.turns = turns;
  }

  private async run(userText: string, answer: (signal: AbortSignal) => AsyncIterable<string>) {
    this.error = undefined;
    this.plansUrl = undefined;
    this.notice = undefined;
    this.controller = new AbortController();
    const { signal } = this.controller;
    this.turns = [
      ...this.turns,
      { role: 'user', text: userText, status: 'done' },
      { role: 'assistant', text: '', status: 'streaming' },
    ];
    try {
      for await (const text of answer(signal)) {
        this.patchLast({ text: this.turns.at(-1)!.text + text });
      }
      this.patchLast({ status: 'done' });
    } catch (error) {
      if (signal.aborted) {
        this.patchLast({ status: 'stopped' });
      } else {
        this.patchLast({ status: 'failed' });
        this.error = errorKey(error);
        this.plansUrl = purchaseUrl(error);
      }
    }
  }

  /** The conversation with Nexus, shared with the Nexus app (ADR-0043). */
  private conversation(): NexusChat {
    this.chat ??= new NexusChat(
      authorizedFetch(this.bridge, 'assistant', this.fetchImpl),
      this.config!.assistantApi,
      this.incognito,
    );
    return this.chat;
  }

  async send(event?: Event) {
    event?.preventDefault();
    const message = this.draft.trim();
    if (!message || this.streaming) return;
    this.draft = '';
    await this.run(message, (signal) => this.conversation().ask(message, signal));
  }

  async pageTask(task: Task) {
    if (this.streaming) return;
    let page;
    try {
      page = await this.bridge.getActivePageContent();
    } catch (error) {
      this.error = errorKey(error);
      return;
    }
    const request: Record<Task, StringKey> = {
      summarize: 'assistantSummarizePage',
      explain: 'assistantExplainPage',
      translate: 'assistantTranslatePage',
    };
    const label = t('assistantPageRequest', page.title || page.url);
    // The request goes in the user's words; the page travels as data (kontekst_strony).
    await this.run(label, (signal) =>
      this.conversation().ask(t(request[task]), signal, {
        url: page.url,
        title: page.title,
        text: page.text,
      }),
    );
  }

  stop() {
    this.controller?.abort();
  }

  async saveNote(text: string) {
    try {
      const collections: Collection[] = await this.bridge.listCollections();
      const notes =
        collections.find((collection) => collection.name === NOTES_COLLECTION) ??
        (await this.bridge.createCollection(NOTES_COLLECTION));
      const title =
        text
          .split('\n')
          .find((line) => line.trim())
          ?.replace(/^[#>*\-\s]+/, '')
          .slice(0, 80) ?? t('notesTitle');
      await this.bridge.addToCollection(notes.id, { kind: 'note', title, url: '', text });
      this.notice = 'assistantSaved';
    } catch {
      this.error = 'errorTitle';
    }
  }

  private onKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      void this.send();
    }
  }

  protected override render() {
    if (!this.config) {
      return this.error
        ? html`<nx-alert tone="danger" heading=${t('errorTitle')}></nx-alert>`
        : html`<nx-spinner label=${t('loading')}></nx-spinner>`;
    }
    if (!this.config.signedIn) {
      return html`<section class="panel">
        <h1 class="panel__title">${t('assistantTitle')}</h1>
        <p>${t('signedOut')}</p>
        <nx-button variant="primary" @click=${() => void this.bridge.startSignIn()}
          >${t('signIn')}</nx-button
        >
      </section>`;
    }
    const busy = this.streaming;
    return html`<section class="panel">
      <h1 class="panel__title">${t('assistantTitle')}</h1>
      <nx-switch
        .checked=${this.incognito}
        ?disabled=${this.config.incognito}
        @nx-change=${(e: CustomEvent<{ checked: boolean }>) => this.setIncognito(e.detail.checked)}
        >${t('assistantIncognito')}</nx-switch
      >
      ${this.incognito ? html`<p class="panel__muted">${t('assistantIncognitoHint')}</p>` : nothing}
      <div class="panel__actions" role="group" aria-label=${t('assistantTitle')}>
        <nx-button size="sm" ?disabled=${busy} @click=${() => void this.pageTask('summarize')}
          >${t('assistantSummarizePage')}</nx-button
        >
        <nx-button size="sm" ?disabled=${busy} @click=${() => void this.pageTask('explain')}
          >${t('assistantExplainPage')}</nx-button
        >
        <nx-button size="sm" ?disabled=${busy} @click=${() => void this.pageTask('translate')}
          >${t('assistantTranslatePage')}</nx-button
        >
      </div>
      ${
        this.turns.length
          ? html`<ol class="conversation" aria-live="polite">
              ${this.turns.map(
                (turn) =>
                  html`<li
                    class="turn turn--${turn.role}"
                    aria-busy=${turn.status === 'streaming' ? 'true' : 'false'}
                  >
                    <span class="turn__author"
                      >${turn.role === 'user' ? t('assistantYou') : t('assistantTitle')}</span
                    >
                    ${turn.role === 'user' ? html`<p class="turn__text">${turn.text}</p>` : html`<div class="turn__text markdown">${unsafeHTML(renderMarkdown(turn.text))}</div>`}
                    ${turn.status === 'stopped' ? html`<p class="turn__meta">${t('assistantStopped')}</p>` : nothing}
                    ${
                      turn.role === 'assistant' && turn.status === 'done' && turn.text
                        ? html`<nx-button
                            size="sm"
                            variant="ghost"
                            @click=${() => void this.saveNote(turn.text)}
                            >${t('assistantSaveNote')}</nx-button
                          >`
                        : nothing
                    }
                  </li>`,
              )}
            </ol>`
          : html`<p class="panel__intro">${t('assistantIntro')}</p>`
      }
      ${
        this.error
          ? html`<nx-alert
              tone=${this.plansUrl ? 'info' : 'danger'}
              heading=${this.plansUrl ? t(this.error) : t('errorTitle')}
            >
              ${
                this.plansUrl
                  ? html`<nx-button
                      size="sm"
                      @click=${() => void this.bridge.openUrl(this.plansUrl!)}
                      >${t('assistantPlans')}</nx-button
                    >`
                  : t(this.error)
              }
            </nx-alert>`
          : nothing
      }
      ${this.notice ? html`<nx-alert tone="success" heading=${t(this.notice)}></nx-alert>` : nothing}
      <form class="composer" @submit=${(e: Event) => void this.send(e)}>
        <nx-text-field
          multiline
          label=${t('assistantMessage')}
          .value=${this.draft}
          @nx-input=${(e: CustomEvent<{ value: string }>) => (this.draft = e.detail.value)}
          @keydown=${this.onKeydown}
        ></nx-text-field>
        ${
          busy
            ? html`<nx-button variant="secondary" @click=${() => this.stop()}
                >${t('assistantStop')}</nx-button
              >`
            : html`<nx-button
                variant="primary"
                type="submit"
                ?disabled=${!this.draft.trim()}
                @click=${(e: Event) => void this.send(e)}
                >${t('assistantSend')}</nx-button
              >`
        }
      </form>
    </section>`;
  }
}

export function defineAssistantApp(): void {
  defineElement('nexus-assistant-app', NexusAssistantApp);
}
