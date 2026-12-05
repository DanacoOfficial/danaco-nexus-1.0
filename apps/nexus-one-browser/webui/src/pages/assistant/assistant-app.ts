// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/assistant/assistant-app.ts
// Responsibility:   Implements assistant-app.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement, nothing } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import type { BrowserBridge, Collection, ServiceConfig } from '../../browser-bridge.js';
import { language, t, type StringKey } from '../../i18n.js';
import { brandMark } from '../../brand-mark.js';
import { renderMarkdown } from '../../markdown.js';
import { defineElement, pageBridge } from '../../page.js';
import { errorKey, purchaseUrl } from '../../assistant-errors.js';
import {
  listConversations,
  loadConversation,
  NexusChat,
  type ConversationSummary,
} from '../../nexus-chat.js';
import { authorizedFetch } from '../../services.js';
import { DOCUMENT_TYPES, fileFromActive, putInCloud } from '../../document-attachments.js';
import { NexusCloud } from '../../nexus-cloud.js';
import {
  calendarEventUrl,
  conversationUrl,
  PAGES_FOLDER,
  pageAsMarkdown,
} from '../../nexus-links.js';
import './assistant.css';
import { icon } from '../../ui/icons.js';
import { pill } from '../../ui/surface.js';
import '../../ui/pane.css';

type Task = 'summarize' | 'explain' | 'translate' | 'remember';

interface Turn {
  role: 'user' | 'assistant';
  text: string;
  status: 'streaming' | 'done' | 'stopped' | 'failed';
}

const NOTES_COLLECTION = 'Notes';
const PDF_TYPE = 'application/pdf';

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
    history: { state: true },
    attachments: { state: true },
    uploading: { state: true },
  };

  declare attachments: { path: string; name: string }[];
  declare uploading: boolean;

  declare config: ServiceConfig | undefined;
  declare turns: Turn[];
  declare draft: string;
  declare error: StringKey | undefined;
  declare plansUrl: string | undefined;
  declare notice: StringKey | undefined;
  /** Incognito conversation: Nexus keeps no history of it (ADR-0043). */
  declare incognito: boolean;
  /** The account's past conversations while the history list is open (same as the Nexus app). */
  declare history: ConversationSummary[] | undefined;

  bridge: BrowserBridge = pageBridge();
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis);
  private chat: NexusChat | undefined;
  private controller: AbortController | undefined;

  constructor() {
    super();
    this.turns = [];
    this.draft = '';
    this.incognito = false;
    this.attachments = [];
    this.uploading = false;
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

  /** Opens or closes the list of past conversations. */
  async toggleHistory() {
    if (this.history) {
      this.history = undefined;
      return;
    }
    this.error = undefined;
    try {
      this.history = await listConversations(this.authorized(), this.config!.assistantApi);
    } catch (error) {
      this.error = errorKey(error);
    }
  }

  /** Continues a past conversation here: its turns, then new messages go to it. */
  async openConversation(id: string) {
    // An incognito window keeps every conversation incognito (ADR-0043).
    if (this.config?.incognito) return;
    this.error = undefined;
    try {
      const turns = await loadConversation(this.authorized(), this.config!.assistantApi, id);
      this.controller?.abort();
      void this.chat?.discard();
      this.incognito = false;
      this.chat = new NexusChat(this.authorized(), this.config!.assistantApi);
      this.chat.conversationId = id;
      this.turns = turns.map((turn) => ({ ...turn, status: 'done' }));
      this.history = undefined;
    } catch (error) {
      this.error = errorKey(error);
    }
  }

  newConversation() {
    this.controller?.abort();
    void this.chat?.discard();
    this.chat = undefined;
    this.turns = [];
    this.history = undefined;
    this.error = undefined;
  }

  private authorized() {
    return authorizedFetch(this.bridge, 'assistant', this.fetchImpl);
  }

  private renderHistory(history: ConversationSummary[]) {
    if (!history.length) return html`<p class="panel__muted">${t('assistantHistoryEmpty')}</p>`;
    const when = (iso: string) =>
      new Date(iso).toLocaleString(language(), {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    return html`<ul class="history" aria-label=${t('assistantHistory')}>
      ${history.map(
        (item) =>
          html`<li>
            <button
              type="button"
              class="history__item"
              @click=${() => void this.openConversation(item.id)}
            >
              <span class="history__title">${item.title || t('assistantUntitled')}</span>
              <small
                >${when(item.updated_at)} ·
                ${t(item.zrodlo === 'nexus-one' ? 'assistantFromBrowser' : 'assistantFromApp')}</small
              >
            </button>
          </li>`,
      )}
    </ul>`;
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

  private cloud(): NexusCloud {
    return new NexusCloud(
      authorizedFetch(this.bridge, 'cloud', this.fetchImpl),
      this.config!.cloudApi,
    );
  }

  /** Asks about Cloud files: Nexus reads documents itself, the browser only hands them over. */
  private askAboutFiles(message: string, paths: string[]) {
    const cloud = this.cloud();
    return (signal: AbortSignal) =>
      this.conversation().askWithFiles(
        message,
        paths,
        (files, text, id) => cloud.toConversation(files, text, id),
        signal,
      );
  }

  /** Puts files from the computer in the Cloud and attaches them to the next message. */
  async attachFromComputer(files: FileList | File[]) {
    this.uploading = true;
    this.error = undefined;
    try {
      const cloud = this.cloud();
      for (const file of files) {
        const path = await putInCloud(cloud, file);
        this.attachments = [...this.attachments, { path, name: file.name }];
      }
    } catch (error) {
      this.error = errorKey(error);
      this.plansUrl = purchaseUrl(error);
    } finally {
      this.uploading = false;
    }
  }

  removeAttachment(path: string) {
    this.attachments = this.attachments.filter((item) => item.path !== path);
  }

  async send(event?: Event) {
    event?.preventDefault();
    const message = this.draft.trim();
    if (!message || this.streaming) return;
    this.draft = '';
    const paths = this.attachments.map((item) => item.path);
    this.attachments = [];
    await this.run(
      message,
      paths.length
        ? this.askAboutFiles(message, paths)
        : (signal) => this.conversation().ask(message, signal),
    );
  }

  /** The open PDF as a Cloud file; the PDF viewer gives the page no text to read. */
  private async openPdfInCloud(): Promise<string> {
    return putInCloud(this.cloud(), fileFromActive(await this.bridge.getActivePageFile()));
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
      remember: 'assistantRememberPrompt',
    };
    const label = t('assistantPageRequest', page.title || page.url);
    if (page.mimeType === PDF_TYPE) {
      this.uploading = true;
      let path: string;
      try {
        path = await this.openPdfInCloud();
      } catch (error) {
        this.error = errorKey(error);
        this.plansUrl = purchaseUrl(error);
        return;
      } finally {
        this.uploading = false;
      }
      await this.run(label, this.askAboutFiles(t(request[task]), [path]));
      return;
    }
    // The request goes in the user's words; the page travels as data (kontekst_strony).
    await this.run(label, (signal) =>
      this.conversation().ask(t(request[task]), signal, {
        url: page.url,
        title: page.title,
        text: page.text,
      }),
    );
  }

  /** Saves the open page in the Cloud: a Markdown file, or the PDF itself. */
  async savePageToFiles() {
    if (this.streaming || this.uploading) return;
    this.error = undefined;
    this.uploading = true;
    try {
      const page = await this.bridge.getActivePageContent();
      if (page.mimeType === PDF_TYPE) await this.openPdfInCloud();
      else await putInCloud(this.cloud(), pageAsMarkdown(page), PAGES_FOLDER);
      this.notice = 'cloudSaved';
    } catch (error) {
      this.error = errorKey(error);
      this.plansUrl = purchaseUrl(error);
    } finally {
      this.uploading = false;
    }
  }

  /** Opens the Nexus calendar with a new event about the open page. */
  async addToCalendar() {
    try {
      const page = await this.bridge.getActivePageContent();
      await this.bridge.openUrl(
        calendarEventUrl(this.config!.issuer, page.title || page.url, page.url),
      );
    } catch (error) {
      this.error = errorKey(error);
    }
  }

  /** Opens the conversation shown here in the Nexus app; it is the same one. */
  async openInNexus() {
    const id = this.chat?.conversationId;
    if (id) await this.bridge.openUrl(conversationUrl(this.config!.issuer, id));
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
    return html`<section class="pane assistant">
      <header class="pane-head">
        ${brandMark('assistant-mark')}
        <h1 class="pane-title">${t('assistantTitle')}</h1>
        ${this.incognito ? pill('info', t('assistantIncognito')) : nothing}
      </header>
      <div class="panel__actions" role="group" aria-label=${t('assistantHistory')}>
        ${
          this.config.incognito
            ? nothing
            : html`<nx-button
                size="sm"
                variant="ghost"
                aria-pressed=${this.history ? 'true' : 'false'}
                ?disabled=${busy}
                @click=${() => void this.toggleHistory()}
                >${t('assistantHistory')}</nx-button
              >`
        }
        <nx-button
          size="sm"
          variant="ghost"
          ?disabled=${busy || !this.turns.length}
          @click=${() => this.newConversation()}
          >${t('newtabNewConversation')}</nx-button
        >
        ${
          this.chat?.conversationId && !this.incognito
            ? html`<nx-button size="sm" variant="ghost" @click=${() => void this.openInNexus()}
                >${t('assistantOpenInNexus')}</nx-button
              >`
            : nothing
        }
      </div>
      ${this.history ? this.renderHistory(this.history) : nothing}
      <nx-switch
        .checked=${this.incognito}
        ?disabled=${this.config.incognito}
        @nx-change=${(e: CustomEvent<{ checked: boolean }>) => this.setIncognito(e.detail.checked)}
        >${t('assistantIncognito')}</nx-switch
      >
      ${this.incognito ? html`<p class="panel__muted">${t('assistantIncognitoHint')}</p>` : nothing}
      <h2 class="pane-group">${t('assistantPageTasks')}</h2>
      <div class="panel__actions" role="group" aria-label=${t('assistantPageTasks')}>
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
      <h2 class="pane-group">${t('assistantSendToNexus')}</h2>
      <div class="panel__actions" role="group" aria-label=${t('assistantSendToNexus')}>
        <nx-button
          size="sm"
          ?disabled=${busy || this.incognito}
          @click=${() => void this.pageTask('remember')}
          >${t('assistantRemember')}</nx-button
        >
        <nx-button
          size="sm"
          ?disabled=${busy || this.uploading}
          @click=${() => void this.savePageToFiles()}
          >${t('assistantSaveToFiles')}</nx-button
        >
        <nx-button size="sm" @click=${() => void this.addToCalendar()}
          >${t('assistantAddToCalendar')}</nx-button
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
                    <span class="turn__author ${turn.role === 'user' ? 'visually-hidden' : ''}"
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
          : html`<div class="pane-empty">
              <span class="pane-empty__icon">${icon('assistant')}</span>
              <p>${t('assistantIntro')}</p>
            </div>`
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
      ${
        this.attachments.length
          ? html`<ul class="assistant-files" aria-label=${t('newtabAttach')}>
              ${this.attachments.map(
                (item) =>
                  html`<li class="assistant-files__item">
                    <span class="assistant-files__name">${item.name}</span>
                    <button
                      type="button"
                      class="assistant-files__remove"
                      aria-label=${t('newtabAttachRemove', item.name)}
                      @click=${() => this.removeAttachment(item.path)}
                    >
                      ×
                    </button>
                  </li>`,
              )}
            </ul>`
          : nothing
      }
      ${this.uploading ? html`<nx-progress label=${t('assistantUploading')}></nx-progress>` : nothing}
      <form
        class="chat-input"
        @submit=${(e: Event) => {
          e.preventDefault();
          void this.send(e);
        }}
      >
        <label class="assistant-attach" title=${t('newtabAttachComputer')}>
          ${icon('attach')}
          <input
            type="file"
            multiple
            hidden
            accept=${DOCUMENT_TYPES}
            aria-label=${t('newtabAttachComputer')}
            ?disabled=${busy || this.uploading}
            @change=${(e: Event) => {
              const input = e.target as HTMLInputElement;
              if (input.files?.length) void this.attachFromComputer(input.files);
              input.value = '';
            }}
          />
        </label>
        <textarea
          class="chat-input__field"
          rows="1"
          aria-label=${t('assistantMessage')}
          placeholder=${t('assistantPlaceholder')}
          .value=${this.draft}
          @input=${(e: Event) => (this.draft = (e.target as HTMLTextAreaElement).value)}
          @keydown=${this.onKeydown}
        ></textarea>
        ${
          busy
            ? html`<button type="button" class="chat-input__stop" @click=${() => this.stop()}>
                ${t('assistantStop')}
              </button>`
            : html`<button
                type="submit"
                class="chat-input__send"
                aria-label=${t('assistantSend')}
                ?disabled=${!this.draft.trim()}
              >
                →
              </button>`
        }
      </form>
    </section>`;
  }
}

export function defineAssistantApp(): void {
  defineElement('nexus-assistant-app', NexusAssistantApp);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
