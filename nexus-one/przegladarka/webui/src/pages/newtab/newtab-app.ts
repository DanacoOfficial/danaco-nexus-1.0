import { html, LitElement, nothing, svg } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { errorKey, purchaseUrl } from '../../assistant-errors.js';
import { brandMark } from '../../brand-mark.js';
import type {
  BrowserBridge,
  Collection,
  PageContent,
  ServiceConfig,
  SyncStatus,
  TopSite,
  Workspace,
} from '../../browser-bridge.js';
import { formatBytes, language, t, type StringKey } from '../../i18n.js';
import { renderMarkdown } from '../../markdown.js';
import { defineElement, pageBridge } from '../../page.js';
import { NexusChat, type PageContext } from '../../nexus-chat.js';
import { nextEvents, type CalendarToday } from '../../nexus-calendar.js';
import { NexusCloud, saveBlob, type CloudEntry, type CloudQuota } from '../../nexus-cloud.js';
import { authorizedFetch } from '../../services.js';

type Mode = 'ask' | 'web' | 'files';

interface Turn {
  role: 'user' | 'assistant';
  text: string;
  status: 'streaming' | 'done' | 'stopped' | 'failed';
}

const MODE_LABELS: Record<Mode, StringKey> = {
  ask: 'newtabModeAsk',
  web: 'newtabSearch',
  files: 'newtabModeFiles',
};

const PLACEHOLDERS: Record<Mode, StringKey> = {
  ask: 'newtabAskPlaceholder',
  web: 'newtabWebPlaceholder',
  files: 'newtabFilesPlaceholder',
};

const SYNC_LABELS: Record<Exclude<SyncStatus, 'off'>, StringKey> = {
  starting: 'newtabSyncStarting',
  active: 'newtabSyncActive',
  paused: 'newtabSyncPaused',
  error: 'newtabSyncError',
};

// Icons of the modes (mock-up): the assistant's spark, a magnifier, a cloud; 16 px, currentColor.
const MODE_ICONS: Record<Mode, ReturnType<typeof svg>> = {
  ask: svg`<path d="M8 1.5l1.6 4.2 4.4 1.3-4.4 1.3L8 12.5 6.4 8.3 2 7l4.4-1.3z"/>`,
  web: svg`<circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" stroke-width="1.5"/>
    <path d="M10.2 10.2l3.3 3.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`,
  files: svg`<path d="M4.5 12.5h7.25a2.75 2.75 0 0 0 .4-5.47A4 4 0 0 0 4.4 6.4 3.05 3.05 0 0 0 4.5 12.5z"
    fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>`,
};

// Files attached from the computer go to this Cloud folder first: Nexus takes conversation
// files from the Cloud (POST /api/cloud/do-rozmowy) when the browser signs in with a token.
const ATTACHMENTS_FOLDER = '/Nexus One';
const PAPERCLIP = svg`<path d="M11.5 6.5 7.2 10.8a1.6 1.6 0 0 1-2.3-2.3l4.6-4.6a2.6 2.6 0 0 1 3.7 3.7l-4.8 4.8a3.6 3.6 0 0 1-5.1-5.1L7.6 3"
  fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;

// Suggestions of the mock-up: questions about the open tabs, a Cloud file search, a prompt.
const SUGGESTIONS: StringKey[] = [
  'newtabSuggestTabs',
  'newtabSuggestFindFile',
  'newtabSuggestCompare',
  'newtabSuggestPlan',
];
const ABOUT_TABS: StringKey[] = ['newtabSuggestTabs', 'newtabSuggestCompare'];

/** What a collection holds, as on the mock-up: "pages, notes"; the count when it is empty. */
export function collectionSummary(collection: Collection): string {
  const kinds = new Set(collection.items.map((item) => item.kind));
  const parts = [
    ...(kinds.has('page') ? [t('newtabCollectionPages')] : []),
    ...(kinds.has('note') ? [t('newtabCollectionNotes')] : []),
  ];
  return parts.length ? parts.join(', ') : t('collectionsItems', 0);
}

/**
 * The open tabs as one page context of a question (Nexus takes one page per message): the
 * first tab's address, the titles, and every tab as a numbered section.
 */
export function tabsContext(tabs: PageContent[]): PageContext {
  return {
    url: tabs[0]!.url,
    title: tabs.map((tab) => tab.title).join(' · '),
    text: tabs
      .map((tab, index) => `[${index + 1}] ${tab.title}\n${tab.url}\n\n${tab.text}`)
      .join('\n\n---\n\n'),
  };
}

// Tile colours for sites without an icon: stable per host, from the Laguna palette and neighbours.
const TILE_COLOURS = ['#14D2B8', '#1FA8F0', '#5B6CFF', '#8B4DFF', '#E0559B', '#F2994A', '#13A57E'];

export function tileColour(host: string): string {
  let hash = 0;
  for (const char of host) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TILE_COLOURS[hash % TILE_COLOURS.length]!;
}

export function greetingKey(hour: number): StringKey {
  if (hour < 12) return 'newtabGreetingMorning';
  return hour < 18 ? 'newtabGreetingDay' : 'newtabGreetingEvening';
}

// File badges of the "Recent in Cloud" card: type and colour by extension (mock-up, ADR-0042).
const FILE_COLOURS: Record<string, string> = {
  pdf: '#D93F44',
  doc: '#1F6FEB',
  odt: '#1F6FEB',
  rtf: '#1F6FEB',
  xls: '#13855F',
  ods: '#13855F',
  csv: '#13855F',
  ppt: '#C2620F',
  odp: '#C2620F',
  jpg: '#7A3DEB',
  jpeg: '#7A3DEB',
  png: '#7A3DEB',
  gif: '#7A3DEB',
  svg: '#7A3DEB',
  webp: '#7A3DEB',
};

export function fileBadge(name: string): { label: string; colour: string } {
  const dot = name.lastIndexOf('.');
  // Office Open XML extensions show as their classic names (docx → DOC).
  const ext =
    dot > 0
      ? name
          .slice(dot + 1)
          .toLowerCase()
          .replace(/^(doc|xls|ppt)x$/, '$1')
      : '';
  return {
    label: ext ? ext.slice(0, 4).toUpperCase() : '·',
    colour: FILE_COLOURS[ext] ?? '#56607A',
  };
}

/** "today, 09:12", "yesterday" or the date of a file change. */
export function changedLabel(iso: string | null, now: Date): string {
  if (!iso) return '';
  const changed = new Date(iso);
  const day = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((day(now) - day(changed)) / 86_400_000);
  if (days === 0) {
    return t(
      'newtabChangedToday',
      changed.toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' }),
    );
  }
  if (days === 1) return t('newtabChangedYesterday');
  return changed.toLocaleDateString(language(), { day: 'numeric', month: 'long' });
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * New tab page (ADR-0030, ADR-0042): the Nexus mark, one field that asks the assistant or searches
 * the web, the conversation inline, shortcuts, collections and workspaces. Each data source loads
 * on its own so one failing source does not blank the page.
 */
export class NexusNewTabApp extends LitElement {
  static override properties = {
    mode: { state: true },
    draft: { state: true },
    turns: { state: true },
    error: { state: true },
    plansUrl: { state: true },
    collapsed: { state: true },
    config: { state: true },
    sites: { state: true },
    workspaces: { state: true },
    collections: { state: true },
    files: { state: true },
    recent: { state: true },
    incognito: { state: true },
    calendar: { state: true },
    sync: { state: true },
    quota: { state: true },
    shortcuts: { state: true },
    adding: { state: true },
    shortcutError: { state: true },
    attachments: { state: true },
    attaching: { state: true },
    attachResults: { state: true },
    uploading: { state: true },
  };

  declare mode: Mode;
  declare draft: string;
  declare turns: Turn[];
  declare error: StringKey | undefined;
  declare plansUrl: string | undefined;
  declare collapsed: boolean;
  declare config: ServiceConfig | undefined;
  declare sites: TopSite[] | undefined;
  declare workspaces: Workspace[] | undefined;
  declare collections: Collection[] | undefined;
  /** Results of the "Search files" mode. */
  declare files: CloudEntry[] | undefined;
  /** Recently changed files of the account's Nexus Cloud. */
  declare recent: CloudEntry[] | undefined;
  /** Incognito conversation: Nexus keeps no history of it (ADR-0043). */
  declare incognito: boolean;
  /** The rest of today in the account's Nexus calendar. */
  declare calendar: CalendarToday | undefined;
  /** Sync and Cloud storage of the account, above the page (ADR-0042 mock-up). */
  declare sync: SyncStatus | undefined;
  declare quota: CloudQuota | undefined;
  /** Shortcuts the user added ("Add" tile of the mock-up), before the most visited sites. */
  declare shortcuts: TopSite[];
  declare adding: boolean;
  declare shortcutError: boolean;
  /** Cloud files that go with the next question (the mock-up's paperclip). */
  declare attachments: CloudEntry[];
  declare attaching: boolean;
  declare attachResults: CloudEntry[] | undefined;
  declare uploading: boolean;

  bridge: BrowserBridge = pageBridge();
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis);
  now: () => Date = () => new Date();
  /** Query of the page: `?ask=` comes from the "@nexus" keyword of the address bar. */
  query: () => string = () => location.search;
  /** Drops the query once handled, so a reload does not ask again. */
  clearQuery = () => history.replaceState(null, '', location.pathname);
  saveFile = saveBlob;
  private chat: NexusChat | undefined;
  private controller: AbortController | undefined;

  constructor() {
    super();
    this.mode = 'ask';
    this.draft = '';
    this.turns = [];
    this.collapsed = false;
    this.incognito = false;
    this.shortcuts = [];
    this.adding = false;
    this.shortcutError = false;
    this.attachments = [];
    this.attaching = false;
    this.uploading = false;
  }

  protected override createRenderRoot() {
    return this;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.bridge.onAccountChanged(() => {
      this.newConversation();
      void this.load();
    });
    void this.load();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.controller?.abort();
    void this.chat?.discard();
  }

  /** Switches between a kept and an incognito conversation; either starts afresh. */
  setIncognito(on: boolean) {
    if (this.config?.incognito || on === this.incognito) return;
    this.newConversation();
    this.incognito = on;
  }

  async load() {
    const [config, sites, workspaces, collections, layout, shortcuts] = await Promise.allSettled([
      this.bridge.getServiceConfig(),
      this.bridge.topSites(),
      this.bridge.listWorkspaces(),
      this.bridge.listCollections(),
      this.bridge.getLayout(),
      this.bridge.listShortcuts(),
    ]);
    this.shortcuts = shortcuts.status === 'fulfilled' ? shortcuts.value : [];
    this.collapsed = layout.status === 'fulfilled' && layout.value.conversationCollapsed;
    this.config = config.status === 'fulfilled' ? config.value : undefined;
    if (this.config?.incognito) this.incognito = true;
    this.sites = sites.status === 'fulfilled' ? sites.value : [];
    this.workspaces = workspaces.status === 'fulfilled' ? workspaces.value : [];
    this.collections = collections.status === 'fulfilled' ? collections.value : [];
    if (this.config?.signedIn) {
      const [recent, calendar, sync, quota] = await Promise.allSettled([
        this.cloud().recent(4),
        nextEvents(authorizedFetch(this.bridge, 'assistant', this.fetchImpl), this.config.issuer),
        this.bridge.getSyncStatus(),
        this.cloud().quota(),
      ]);
      this.recent = recent.status === 'fulfilled' ? recent.value : [];
      // Without a paid plan, the calendar scope or the calendar itself the card stays away.
      this.calendar = calendar.status === 'fulfilled' ? calendar.value : undefined;
      this.sync = sync.status === 'fulfilled' ? sync.value : undefined;
      this.quota = quota.status === 'fulfilled' ? quota.value : undefined;
    } else {
      this.sync = undefined;
      this.quota = undefined;
    }
    const ask = new URLSearchParams(this.query()).get('ask')?.trim();
    if (ask) {
      this.clearQuery();
      this.mode = 'ask';
      this.draft = ask;
      await this.submit();
    }
  }

  private cloud(): NexusCloud {
    return new NexusCloud(
      authorizedFetch(this.bridge, 'cloud', this.fetchImpl),
      this.config!.cloudApi,
    );
  }

  /** Searches the account's Cloud files by name ("Search files" mode, ADR-0042). */
  async searchFiles(text: string) {
    this.error = undefined;
    this.plansUrl = undefined;
    try {
      this.files = await this.cloud().search(text);
    } catch (error) {
      this.files = undefined;
      this.error = errorKey(error);
      this.plansUrl = purchaseUrl(error);
    }
  }

  async openFile(entry: CloudEntry) {
    if (entry.type === 'folder') {
      await this.bridge.openUrl(`${this.config!.issuer}/m/cloud`);
      return;
    }
    try {
      this.saveFile(await this.cloud().download(entry.path), entry.name);
    } catch (error) {
      this.error = errorKey(error);
    }
  }

  private get streaming() {
    return this.turns.at(-1)?.status === 'streaming';
  }

  private patchLast(last: Partial<Turn>) {
    const turns = [...this.turns];
    turns[turns.length - 1] = { ...turns[turns.length - 1]!, ...last };
    this.turns = turns;
  }

  /** The conversation with Nexus, created on the first question (ADR-0043). */
  private conversation(): NexusChat {
    this.chat ??= new NexusChat(
      authorizedFetch(this.bridge, 'assistant', this.fetchImpl),
      this.config!.assistantApi,
      this.incognito,
    );
    return this.chat;
  }

  /** `page`: what the question is about, sent as data (the open tabs). */
  async submit(event?: Event, page?: PageContext) {
    event?.preventDefault();
    const text = this.draft.trim();
    if (!text || this.streaming) return;
    if (this.mode === 'web') {
      this.draft = '';
      await this.bridge.search(text);
      return;
    }
    if (!this.config?.signedIn) {
      this.error = 'signedOut';
      return;
    }
    if (this.mode === 'files') {
      await this.searchFiles(text);
      return;
    }
    this.draft = '';
    this.error = undefined;
    this.plansUrl = undefined;
    // A new question shows its answer even when the conversation is kept collapsed.
    this.collapsed = false;
    this.controller = new AbortController();
    const { signal } = this.controller;
    this.turns = [
      ...this.turns,
      { role: 'user', text, status: 'done' },
      { role: 'assistant', text: '', status: 'streaming' },
    ];
    const paths = this.attachments.map((entry) => entry.path);
    this.attachments = [];
    this.attaching = false;
    const cloud = this.cloud();
    const answer = paths.length
      ? this.conversation().askWithFiles(
          text,
          paths,
          (files, message, id) => cloud.toConversation(files, message, id),
          signal,
        )
      : this.conversation().ask(text, signal, page);
    try {
      for await (const chunk of answer) {
        this.patchLast({ text: this.turns.at(-1)!.text + chunk });
      }
      this.patchLast({ status: 'done' });
    } catch (error) {
      this.patchLast({ status: signal.aborted ? 'stopped' : 'failed' });
      if (!signal.aborted) {
        this.error = errorKey(error);
        this.plansUrl = purchaseUrl(error);
      }
    }
  }

  stop() {
    this.controller?.abort();
  }

  /** Cloud files matching `text` for the attachment list. */
  async searchAttachments(text: string) {
    const query = text.trim();
    if (!query) {
      this.attachResults = undefined;
      return;
    }
    try {
      this.attachResults = (await this.cloud().search(query)).filter(
        (entry) => entry.type === 'file',
      );
    } catch (error) {
      this.error = errorKey(error);
    }
  }

  attach(entry: CloudEntry) {
    if (!this.attachments.some((item) => item.path === entry.path)) {
      this.attachments = [...this.attachments, entry];
    }
  }

  detach(path: string) {
    this.attachments = this.attachments.filter((entry) => entry.path !== path);
  }

  /** Puts files from the computer in the Cloud folder of Nexus One and attaches them. */
  async attachFromComputer(files: FileList | File[]) {
    const cloud = this.cloud();
    this.uploading = true;
    try {
      await cloud.ensureFolder(ATTACHMENTS_FOLDER);
      for (const file of files) {
        const path = `${ATTACHMENTS_FOLDER}/${file.name}`;
        await cloud.upload(file, path);
        this.attach({ path, name: file.name, type: 'file', size: file.size } as CloudEntry);
      }
    } catch (error) {
      this.error = errorKey(error);
    } finally {
      this.uploading = false;
    }
  }

  private renderAttach() {
    return html`${
      this.attachments.length
        ? html`<ul class="attachments" aria-label=${t('newtabAttach')}>
            ${this.attachments.map(
              (entry) =>
                html`<li class="chip attachments__item">
                  ${entry.name}
                  <button
                    type="button"
                    class="attachments__remove"
                    aria-label=${t('newtabAttachRemove', entry.name)}
                    @click=${() => this.detach(entry.path)}
                  >
                    ×
                  </button>
                </li>`,
            )}
          </ul>`
        : nothing
    }
    ${
      this.attaching
        ? html`<div class="attach" role="group" aria-label=${t('newtabAttach')}>
            <input
              class="attach__search"
              type="search"
              aria-label=${t('newtabAttachSearch')}
              placeholder=${t('newtabAttachSearch')}
              @input=${(e: Event) =>
                void this.searchAttachments((e.target as HTMLInputElement).value)}
            />
            <label class="chip attach__computer">
              ${this.uploading ? t('loading') : t('newtabAttachComputer')}
              <input
                type="file"
                multiple
                hidden
                ?disabled=${this.uploading}
                @change=${(e: Event) => {
                  const input = e.target as HTMLInputElement;
                  if (input.files?.length) void this.attachFromComputer(input.files);
                }}
              />
            </label>
            ${
              this.attachResults
                ? this.attachResults.length
                  ? html`<ul class="files">
                      ${this.attachResults.map(
                        (entry) =>
                          html`<li>
                            <button
                              type="button"
                              class="files__row"
                              @click=${() => this.attach(entry)}
                            >
                              <span class="files__name">${entry.name}</span>
                              <small>${entry.path}</small>
                            </button>
                          </li>`,
                      )}
                    </ul>`
                  : html`<p class="composer__empty">${t('cloudNoResults')}</p>`
                : nothing
            }
          </div>`
        : nothing
    }`;
  }

  /** Collapses or expands the conversation and remembers the choice (Nexus settings). */
  async setCollapsed(collapsed: boolean) {
    this.collapsed = collapsed;
    await this.bridge.setLayout({ conversationCollapsed: collapsed }).catch(() => undefined);
  }

  /** Saves the window's tabs as a workspace named after the moment (the card's "New"). */
  async newWorkspace() {
    const name = t(
      'newtabWorkspaceName',
      this.now().toLocaleString(language(), {
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      }),
    );
    await this.bridge.saveWorkspace(name);
    this.workspaces = await this.bridge.listWorkspaces();
  }

  newConversation() {
    this.stop();
    this.turns = [];
    void this.chat?.discard();
    this.chat = undefined;
    this.error = undefined;
  }

  suggest(key: StringKey) {
    if (ABOUT_TABS.includes(key)) {
      void this.askAboutTabs(key);
      return;
    }
    this.mode = key === 'newtabSuggestFindFile' ? 'files' : 'ask';
    this.draft = key === 'newtabSuggestFindFile' ? '' : `${t(key)}: `;
    this.querySelector<HTMLTextAreaElement>('.composer__input')?.focus();
  }

  /** Asks `key` about the web pages open in this window (read only on this request). */
  async askAboutTabs(key: StringKey) {
    if (!this.config?.signedIn) {
      this.error = 'signedOut';
      return;
    }
    const tabs = await this.bridge.getOpenTabsContent().catch((): PageContent[] => []);
    if (!tabs.length) {
      this.error = 'newtabNoOpenTabs';
      return;
    }
    this.mode = 'ask';
    this.draft = t(key);
    await this.submit(undefined, tabsContext(tabs));
  }

  private onKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      void this.submit();
    }
  }

  private renderModes() {
    const modes: [Mode, StringKey][] = [
      ['ask', 'newtabModeAsk'],
      ['web', 'newtabSearch'],
      ['files', 'newtabModeFiles'],
    ];
    return html`<div class="composer__modes" role="group" aria-label=${t('newtabModes')}>
      ${modes.map(
        ([mode, label]) =>
          html`<button
            type="button"
            class="composer__mode"
            aria-pressed=${this.mode === mode ? 'true' : 'false'}
            @click=${() => (this.mode = mode)}
          >
            <svg class="composer__mode-icon" viewBox="0 0 16 16" aria-hidden="true">
              ${MODE_ICONS[mode]}
            </svg>
            ${t(label)}
          </button>`,
      )}
      ${
        this.mode === 'ask'
          ? html`<button
              type="button"
              class="composer__mode composer__incognito"
              aria-pressed=${this.incognito ? 'true' : 'false'}
              title=${t('assistantIncognitoHint')}
              ?disabled=${!!this.config?.incognito}
              @click=${() => this.setIncognito(!this.incognito)}
            >
              ${t('assistantIncognito')}
            </button>`
          : nothing
      }
    </div>`;
  }

  private renderThread() {
    if (!this.turns.length) return nothing;
    const messages = this.turns.length;
    if (this.collapsed) {
      return html`<div class="thread__bar">
        <button type="button" class="chip" @click=${() => void this.setCollapsed(false)}>
          ${t('newtabExpand', messages)}
        </button>
      </div>`;
    }
    return html`<div class="thread__bar">
        <button type="button" class="chip" @click=${() => this.newConversation()}>
          ${t('newtabNewConversation')}
        </button>
        <button type="button" class="chip" @click=${() => void this.setCollapsed(true)}>
          ${t('newtabCollapse')}
        </button>
      </div>
      <ol class="thread" aria-label=${t('newtabConversation')} aria-live="polite">
        ${this.turns.map(
          (turn) =>
            html`<li class="bubble bubble--${turn.role}">
              ${
                turn.role === 'user'
                  ? turn.text
                  : html`<span class="bubble__author">Nexus</span>
                      <div class="markdown">${unsafeHTML(renderMarkdown(turn.text))}</div>
                      ${
                        turn.status === 'stopped'
                          ? html`<span class="bubble__meta">${t('assistantStopped')}</span>`
                          : nothing
                      }`
              }
            </li>`,
        )}
      </ol>`;
  }

  private renderComposer() {
    const ask = this.mode === 'ask';
    return html`<form class="composer" @submit=${(e: Event) => void this.submit(e)}>
      ${this.renderModes()} ${ask ? this.renderThread() : nothing}
      ${
        this.error
          ? html`<nx-alert tone=${this.error === 'signedOut' || this.plansUrl ? 'info' : 'danger'}>
              ${t(this.error)}
              ${
                this.error === 'signedOut'
                  ? html`<nx-button size="sm" @click=${() => void this.bridge.startSignIn()}
                      >${t('signIn')}</nx-button
                    >`
                  : nothing
              }
              ${
                this.plansUrl
                  ? html`<nx-button
                      size="sm"
                      @click=${() => void this.bridge.openUrl(this.plansUrl!)}
                      >${t('assistantPlans')}</nx-button
                    >`
                  : nothing
              }
            </nx-alert>`
          : nothing
      }
      <div class="composer__row">
        <textarea
          class="composer__input"
          rows="1"
          aria-label=${t(MODE_LABELS[this.mode])}
          placeholder=${t(PLACEHOLDERS[this.mode])}
          .value=${this.draft}
          @input=${(e: Event) => (this.draft = (e.target as HTMLTextAreaElement).value)}
          @keydown=${(e: KeyboardEvent) => this.onKeydown(e)}
        ></textarea>
        ${
          ask && this.config?.signedIn
            ? html`<button
                type="button"
                class="composer__attach"
                aria-label=${t('newtabAttach')}
                aria-expanded=${this.attaching ? 'true' : 'false'}
                @click=${() => (this.attaching = !this.attaching)}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">${PAPERCLIP}</svg>
              </button>`
            : nothing
        }
        ${
          this.streaming
            ? html`<button type="button" class="composer__send" @click=${() => this.stop()}>
                ${t('assistantStop')}
              </button>`
            : html`<button
                type="submit"
                class="composer__send"
                aria-label=${ask ? t('assistantSend') : t('newtabSearchButton')}
                ?disabled=${!this.draft.trim()}
              >
                →
              </button>`
        }
      </div>
      ${ask ? this.renderAttach() : nothing}
      ${this.mode === 'files' ? this.renderFiles(this.files) : nothing}
      ${
        ask
          ? html`<div class="composer__chips" role="group" aria-label=${t('newtabSuggestions')}>
              ${SUGGESTIONS.map(
                (key) =>
                  html`<button type="button" class="chip" @click=${() => this.suggest(key)}>
                    ${t(key)}
                  </button>`,
              )}
            </div>`
          : nothing
      }
    </form>`;
  }

  private renderFiles(files: CloudEntry[] | undefined) {
    if (!files) return nothing;
    if (!files.length) return html`<p class="composer__empty">${t('cloudNoResults')}</p>`;
    return html`<ul class="files" aria-label=${t('newtabModeFiles')}>
      ${files.map(
        (entry) =>
          html`<li>
            <button type="button" class="files__row" @click=${() => void this.openFile(entry)}>
              <span aria-hidden="true">${entry.type === 'folder' ? '📁' : '📄'}</span>
              <span class="files__name">${entry.name}</span>
              <small>${entry.path}</small>
            </button>
          </li>`,
      )}
    </ul>`;
  }

  private renderStatus() {
    const parts: string[] = [];
    if (this.sync && this.sync !== 'off') parts.push(t(SYNC_LABELS[this.sync]));
    const { used, available } = this.quota ?? { used: null, available: null };
    if (typeof used === 'number' && typeof available === 'number') {
      parts.push(t('newtabCloudQuota', formatBytes(used), formatBytes(used + available)));
    }
    if (!parts.length) return nothing;
    return html`<p class="home__status">${parts.join(' · ')}</p>`;
  }

  async addShortcut(event: Event) {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    const raw = String(data.get('url') ?? '').trim();
    // Addresses typed without a scheme are web addresses.
    const url = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
    try {
      this.shortcuts = await this.bridge.addShortcut(String(data.get('title') ?? ''), url);
      this.adding = false;
      this.shortcutError = false;
    } catch {
      this.shortcutError = true;
    }
  }

  async removeShortcut(url: string) {
    this.shortcuts = await this.bridge.removeShortcut(url);
  }

  private renderTile(site: TopSite, removable: boolean) {
    const host = hostOf(site.url);
    const title = site.title || host;
    return html`<div class="shortcut-tile">
      <button class="shortcut" @click=${() => void this.bridge.openUrl(site.url)}>
        <span class="shortcut__icon" style="background:${tileColour(host)}" aria-hidden="true"
          >${host.charAt(0).toUpperCase()}</span
        >
        <span class="shortcut__title">${title}</span>
      </button>
      ${
        removable
          ? html`<button
              type="button"
              class="shortcut__remove"
              aria-label=${t('newtabShortcutRemove', title)}
              @click=${() => void this.removeShortcut(site.url)}
            >
              ×
            </button>`
          : nothing
      }
    </div>`;
  }

  private renderSites() {
    const own = new Set(this.shortcuts.map((site) => site.url));
    const visited = (this.sites ?? []).filter((site) => !own.has(site.url));
    const tiles = [
      ...this.shortcuts.map((site) => this.renderTile(site, true)),
      ...visited.map((site) => this.renderTile(site, false)),
    ].slice(0, 8);
    return html`<nav aria-label=${t('newtabShortcuts')} class="shortcuts">
        ${tiles}
        <button
          type="button"
          class="shortcut shortcut--add"
          aria-expanded=${this.adding ? 'true' : 'false'}
          @click=${() => ((this.adding = !this.adding), (this.shortcutError = false))}
        >
          <span class="shortcut__icon" aria-hidden="true">+</span>
          <span class="shortcut__title">${t('newtabAddShortcut')}</span>
        </button>
      </nav>
      ${
        this.adding
          ? html`<form class="shortcut-form" @submit=${(e: Event) => void this.addShortcut(e)}>
              <label>
                ${t('newtabShortcutName')}
                <input name="title" maxlength="100" autocomplete="off" />
              </label>
              <label>
                ${t('newtabShortcutUrl')}
                <input name="url" required autocomplete="off" inputmode="url" />
              </label>
              <button type="submit" class="chip">${t('newtabShortcutSave')}</button>
              <button type="button" class="chip" @click=${() => (this.adding = false)}>
                ${t('close')}
              </button>
              ${
                this.shortcutError
                  ? html`<p class="shortcut-form__error" role="alert">
                      ${t('newtabShortcutInvalid')}
                    </p>`
                  : nothing
              }
            </form>`
          : nothing
      }`;
  }

  private renderCards() {
    const collections = (this.collections ?? []).filter((c) => c.items.length).slice(0, 3);
    const workspaces = (this.workspaces ?? []).slice(0, 3);
    const recent = this.recent ?? [];
    const events = this.calendar?.wydarzenia ?? [];
    if (!collections.length && !workspaces.length && !recent.length && !events.length) {
      return nothing;
    }
    const time = (iso: string) =>
      new Date(iso).toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' });
    return html`<div class="cards">
      ${
        events.length
          ? html`<section class="card" aria-labelledby="newtab-calendar">
              <h2 class="card__title" id="newtab-calendar">${t('newtabCalendar')}</h2>
              <button
                type="button"
                class="card__link"
                @click=${() => void this.bridge.openUrl(`${this.config!.issuer}/m/kalendarz`)}
              >
                ${t('newtabCardOpen')}
              </button>
              ${events.map(
                (event) =>
                  html`<button
                    class="card__row card__row--action"
                    @click=${() => void this.bridge.openUrl(`${this.config!.issuer}/m/kalendarz`)}
                  >
                    <span class="card__badge card__badge--time">${time(event.poczatek)}</span>
                    <span
                      >${event.tytul}<small
                        >${time(event.poczatek)}–${time(event.koniec)}${
                          event.miejsce ? ` · ${event.miejsce}` : ''
                        }</small
                      ></span
                    >
                  </button>`,
              )}
              ${
                this.calendar!.pozostale_dzis
                  ? html`<small class="card__more"
                      >${t('newtabCalendarMore', this.calendar!.pozostale_dzis)}</small
                    >`
                  : nothing
              }
            </section>`
          : nothing
      }
      ${
        recent.length
          ? html`<section class="card" aria-labelledby="newtab-recent">
              <h2 class="card__title" id="newtab-recent">${t('newtabRecentFiles')}</h2>
              <button
                type="button"
                class="card__link"
                @click=${() => void this.bridge.openPanel('cloud')}
              >
                ${t('newtabCardOpen')}
              </button>
              ${recent.map((entry) => {
                const badge = fileBadge(entry.name);
                return html`<button
                  class="card__row card__row--action"
                  @click=${() => void this.openFile(entry)}
                >
                  <span
                    class="card__badge card__badge--file"
                    style="background:${badge.colour}"
                    aria-hidden="true"
                    >${badge.label}</span
                  >
                  <span
                    >${entry.name}<small>${changedLabel(entry.modified, this.now())}</small></span
                  >
                </button>`;
              })}
            </section>`
          : nothing
      }
      ${
        collections.length
          ? html`<section class="card" aria-labelledby="newtab-collections">
              <h2 class="card__title" id="newtab-collections">${t('collectionsTitle')}</h2>
              <button
                type="button"
                class="card__link"
                @click=${() => void this.bridge.openPanel('collections')}
              >
                ${t('newtabCardAll')}
              </button>
              ${collections.map(
                (collection) =>
                  html`<div class="card__row">
                    <span class="card__badge">${collection.items.length}</span>
                    <span>${collection.name}<small>${collectionSummary(collection)}</small></span>
                  </div>`,
              )}
            </section>`
          : nothing
      }
      ${
        workspaces.length
          ? html`<section class="card" aria-labelledby="newtab-workspaces">
              <h2 class="card__title" id="newtab-workspaces">${t('workspacesTitle')}</h2>
              <button type="button" class="card__link" @click=${() => void this.newWorkspace()}>
                ${t('newtabCardNew')}
              </button>
              ${workspaces.map(
                (workspace) =>
                  html`<button
                    class="card__row card__row--action"
                    @click=${() => void this.bridge.openWorkspace(workspace.id)}
                  >
                    <span class="card__badge">${workspace.tabs.length}</span>
                    <span
                      >${workspace.name}<small
                        >${t('workspacesTabs', workspace.tabs.length)}${
                          this.sync === 'active' ? ` · ${t('newtabWorkspaceSynced')}` : ''
                        }</small
                      ></span
                    >
                  </button>`,
              )}
            </section>`
          : nothing
      }
    </div>`;
  }

  protected override render() {
    const today = this.now();
    return html`<div class="ambient" aria-hidden="true">
        <span class="ambient__blob ambient__blob--1"></span>
        <span class="ambient__blob ambient__blob--2"></span>
        <span class="ambient__blob ambient__blob--3"></span>
      </div>
      <main class="home">
        <h1 class="visually-hidden">${t('newtabTitle')}</h1>
        <div class="home__top">
          <p class="home__date">
            ${today.toLocaleDateString(language(), {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </p>
          ${this.renderStatus()}
        </div>
        <div class="home__brand">
          ${brandMark('newtab', true)}
          <p class="home__wordmark"><span>nexus</span> <strong>one</strong></p>
          <p class="home__greeting">${t(greetingKey(today.getHours()))}</p>
        </div>
        ${this.renderComposer()}
        ${
          this.sites === undefined
            ? html`<nx-spinner label=${t('loading')}></nx-spinner>`
            : [this.renderSites(), this.renderCards()]
        }
      </main>`;
  }
}

export function defineNewTabApp(): void {
  defineElement('nexus-newtab-app', NexusNewTabApp);
}
