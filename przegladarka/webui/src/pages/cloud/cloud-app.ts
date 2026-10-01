import { html, LitElement, nothing } from 'lit';
import { purchaseUrl } from '../../assistant-errors.js';
import type { BrowserBridge, DownloadEntry, ServiceConfig } from '../../browser-bridge.js';
import { formatBytes, t, type StringKey } from '../../i18n.js';
import {
  canEdit,
  joinPath,
  NexusCloud,
  parentPath,
  saveBlob,
  type CloudEntry,
  type CloudQuota,
  type CloudShare,
} from '../../nexus-cloud.js';
import { defineElement, pageBridge } from '../../page.js';
import { authorizedFetch, ServiceError } from '../../services.js';

const ERRORS: Record<string, StringKey> = {
  network_error: 'offline',
  signed_out: 'signedOut',
  wymagana_usluga_nexus: 'assistantNeedsPlan',
  plan_limit: 'cloudQuota',
};

interface ShareDraft {
  allowEdit: boolean;
  password: string;
  expires: string;
}

const EMPTY_DRAFT: ShareDraft = { allowEdit: false, password: '', expires: '' };

/**
 * Nexus Cloud side panel (ADR-0041): the files of the user's Nexus account through the Nexus file
 * API — browse, search, download, upload and share with people outside Nexus by link.
 */
export class NexusCloudApp extends LitElement {
  static override properties = {
    config: { state: true },
    path: { state: true },
    items: { state: true },
    quota: { state: true },
    query: { state: true },
    results: { state: true },
    uploading: { state: true },
    error: { state: true },
    plansUrl: { state: true },
    downloads: { state: true },
    sharing: { state: true },
    shares: { state: true },
    draft: { state: true },
    copied: { state: true },
  };

  declare config: ServiceConfig | undefined;
  declare path: string;
  declare items: CloudEntry[] | undefined;
  declare quota: CloudQuota | undefined;
  declare query: string;
  declare results: CloudEntry[] | undefined;
  declare uploading: string | undefined;
  declare error: StringKey | undefined;
  declare plansUrl: string | undefined;
  declare downloads: DownloadEntry[] | undefined;
  declare sharing: CloudEntry | undefined;
  declare shares: CloudShare[] | undefined;
  declare draft: ShareDraft;
  declare copied: string | undefined;

  bridge: BrowserBridge = pageBridge();
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis);
  /** Saves a downloaded file on the computer; replaced in tests. */
  saveFile = saveBlob;
  writeClipboard = (text: string) => navigator.clipboard.writeText(text);

  constructor() {
    super();
    this.path = '/';
    this.query = '';
    this.draft = { ...EMPTY_DRAFT };
  }

  protected override createRenderRoot() {
    return this;
  }

  private get cloud() {
    return new NexusCloud(
      authorizedFetch(this.bridge, 'cloud', this.fetchImpl),
      this.config!.cloudApi,
    );
  }

  override async connectedCallback() {
    super.connectedCallback();
    this.bridge.onAccountChanged(() => {
      this.path = '/';
      this.items = undefined;
      this.sharing = undefined;
      void this.start();
    });
    await this.start();
  }

  async start() {
    this.clearError();
    try {
      this.config = await this.bridge.getServiceConfig();
      if (this.config.signedIn) await Promise.all([this.load(), this.loadDownloads()]);
    } catch (error) {
      this.fail(error);
    }
  }

  private fail(error: unknown) {
    this.error =
      error instanceof ServiceError
        ? (ERRORS[error.code] ?? (error.status >= 500 ? 'cloudUnavailable' : 'errorTitle'))
        : 'errorTitle';
    this.plansUrl = purchaseUrl(error);
  }

  private clearError() {
    this.error = undefined;
    this.plansUrl = undefined;
  }

  async load() {
    this.clearError();
    try {
      const [listing, quota] = await Promise.all([
        this.cloud.list(this.path),
        this.cloud.quota().catch(() => undefined),
      ]);
      this.items = listing.entries;
      this.quota = quota;
    } catch (error) {
      this.fail(error);
    }
  }

  async open(entry: CloudEntry) {
    if (entry.type === 'folder') {
      this.path = entry.path;
      this.query = '';
      this.results = undefined;
      await this.load();
      return;
    }
    try {
      this.saveFile(await this.cloud.download(entry.path), entry.name);
    } catch (error) {
      this.fail(error);
    }
  }

  async up() {
    if (this.path === '/') return;
    this.path = parentPath(this.path);
    await this.load();
  }

  async search(query: string) {
    this.query = query;
    if (query.trim().length < 2) {
      this.results = undefined;
      return;
    }
    this.clearError();
    try {
      this.results = await this.cloud.search(query.trim());
    } catch (error) {
      this.fail(error);
    }
  }

  async share(entry: CloudEntry) {
    this.sharing = entry;
    this.shares = undefined;
    this.draft = { ...EMPTY_DRAFT };
    this.copied = undefined;
    this.clearError();
    try {
      this.shares = await this.cloud.shares(entry.path);
    } catch (error) {
      this.fail(error);
    }
  }

  async createShare() {
    const entry = this.sharing!;
    try {
      const share = await this.cloud.createShare({ path: entry.path, ...this.draft });
      this.shares = [...(this.shares ?? []), share];
      this.draft = { ...EMPTY_DRAFT };
      await this.copy(share.url);
    } catch (error) {
      this.fail(error);
    }
  }

  async removeShare(share: CloudShare) {
    try {
      await this.cloud.deleteShare(share.id);
      this.shares = this.shares?.filter((item) => item.id !== share.id);
    } catch (error) {
      this.fail(error);
    }
  }

  async copy(url: string) {
    await this.writeClipboard(url).catch(() => undefined);
    this.copied = url;
  }

  async loadDownloads() {
    try {
      this.downloads = await this.bridge.listDownloads();
    } catch {
      this.downloads = [];
    }
  }

  /** Uploads a finished download to the open folder (PRD: save downloads to Cloud). */
  async saveDownload(download: DownloadEntry) {
    try {
      const data = await this.bridge.readDownload(download.id);
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      await this.upload([
        new File([bytes], download.name, {
          type: download.mimeType || 'application/octet-stream',
        }),
      ]);
    } catch (error) {
      this.fail(error);
    }
  }

  /**
   * Backs up the profile's Nexus data (collections with notes, workspaces, theme and profile kind)
   * as a JSON file in the open folder. Bookmarks, passwords and history are kept by Sync.
   */
  async backupProfile(now = new Date()) {
    try {
      const [collections, workspaces, darkVariant, profileKind] = await Promise.all([
        this.bridge.listCollections(),
        this.bridge.listWorkspaces(),
        this.bridge.getDarkVariant(),
        this.bridge.getProfileKind(),
      ]);
      const backup = {
        format: 'nexus-one-profile-backup',
        version: 1,
        createdAt: now.toISOString(),
        profileKind,
        darkVariant,
        collections,
        workspaces,
      };
      const stamp = now.toISOString().slice(0, 19).replace(/[:T]/g, '-');
      await this.upload([
        new File([JSON.stringify(backup, null, 2)], `nexus-one-backup-${stamp}.json`, {
          type: 'application/json',
        }),
      ]);
    } catch (error) {
      this.fail(error);
    }
  }

  async upload(files: FileList | File[] | null) {
    if (!files?.length) return;
    this.clearError();
    let failure: unknown;
    try {
      for (const file of [...files]) {
        this.uploading = file.name;
        await this.cloud.upload(file, joinPath(this.path, file.name));
      }
    } catch (error) {
      failure = error;
    }
    this.uploading = undefined;
    // Files sent before a failure are listed; the failure stays on screen.
    await this.load();
    if (failure) this.fail(failure);
  }

  protected override render() {
    if (!this.config) {
      return this.error
        ? html`<nx-alert tone="danger" heading=${t('errorTitle')}>${t(this.error)}</nx-alert>`
        : html`<nx-spinner label=${t('loading')}></nx-spinner>`;
    }
    if (!this.config.signedIn) {
      return html`<section class="panel">
        <h1 class="panel__title">${t('cloudTitle')}</h1>
        <p>${t('signedOut')}</p>
        <nx-button variant="primary" @click=${() => void this.bridge.startSignIn()}
          >${t('signIn')}</nx-button
        >
      </section>`;
    }
    const folder = this.path === '/' ? t('cloudTitle') : this.path.split('/').at(-1);
    const entries = this.results ?? this.items;
    return html`<section class="panel">
        <h1 class="panel__title">${folder}</h1>
        <nx-text-field
          type="search"
          label=${t('cloudSearch')}
          .value=${this.query}
          @nx-input=${(e: CustomEvent<{ value: string }>) => void this.search(e.detail.value)}
        ></nx-text-field>
        <div class="panel__actions">
          ${
            this.path !== '/' && !this.results
              ? html`<nx-button size="sm" variant="ghost" @click=${() => void this.up()}
                  >${t('cloudBack')}</nx-button
                >`
              : nothing
          }
          <label class="nx-button" data-variant="secondary" data-size="sm">
            <span class="nx-button__label">${t('cloudUpload')}</span>
            <input
              type="file"
              multiple
              hidden
              aria-label=${t('cloudUpload')}
              @change=${(e: Event) => void this.upload((e.target as HTMLInputElement).files)}
            />
          </label>
          <nx-button
            size="sm"
            variant="secondary"
            ?disabled=${!!this.uploading}
            @click=${() => void this.backupProfile()}
            >${t('cloudBackup')}</nx-button
          >
          <nx-button
            size="sm"
            variant="ghost"
            @click=${() => void this.bridge.openUrl(`${this.config!.issuer}/m/cloud`)}
            >${t('cloudOpenPortal')}</nx-button
          >
        </div>
        ${this.uploading ? html`<nx-progress label=${t('cloudUploading', this.uploading)}></nx-progress>` : nothing}
        ${this.renderError()}
        ${
          entries === undefined
            ? this.error
              ? nothing
              : html`<nx-spinner label=${t('loading')}></nx-spinner>`
            : entries.length
              ? html`<ul class="item-list">
                  ${entries.map((entry) => this.renderEntry(entry))}
                </ul>`
              : html`<p class="panel__muted">
                  ${this.results ? t('cloudNoResults') : t('cloudEmpty')}
                </p>`
        }
        ${this.renderQuota()}
      </section>
      ${this.renderSharing()} ${this.renderDownloads()}`;
  }

  private renderError() {
    if (!this.error) return nothing;
    return html`<nx-alert tone=${this.plansUrl ? 'info' : 'danger'} heading=${t('errorTitle')}
      >${this.error === 'errorTitle' ? '' : t(this.error)}
      ${
        this.plansUrl
          ? html`<nx-button size="sm" @click=${() => void this.bridge.openUrl(this.plansUrl!)}
              >${t('assistantPlans')}</nx-button
            >`
          : html`<nx-button size="sm" @click=${() => void this.load()}>${t('retry')}</nx-button>`
      }
    </nx-alert>`;
  }

  private renderEntry(entry: CloudEntry) {
    return html`<li class="item">
      <div class="item__main">
        <button class="link-button item__title" @click=${() => void this.open(entry)}>
          ${entry.type === 'folder' ? '📁' : '📄'} ${entry.name}
        </button>
        ${
          entry.type === 'file' && entry.size !== null
            ? html`<span class="item__meta">${formatBytes(entry.size)}</span>`
            : nothing
        }
      </div>
      <nx-button size="sm" variant="ghost" @click=${() => void this.share(entry)}
        >${t('cloudShare')}</nx-button
      >
    </li>`;
  }

  private renderQuota() {
    const used = this.quota?.used;
    if (used === null || used === undefined) return nothing;
    const available = this.quota!.available;
    return html`<p class="panel__muted">
      ${
        available === null
          ? t('cloudUsed', formatBytes(used))
          : t('cloudUsage', formatBytes(used), formatBytes(used + available))
      }
    </p>`;
  }

  private renderSharing() {
    const entry = this.sharing;
    if (!entry) return nothing;
    return html`<section class="panel" aria-labelledby="cloud-share">
      <h2 class="panel__title" id="cloud-share">${t('cloudShareTitle', entry.name)}</h2>
      <p class="panel__muted">${t('cloudShareHint')}</p>
      ${
        this.shares === undefined
          ? this.error
            ? nothing
            : html`<nx-spinner label=${t('loading')}></nx-spinner>`
          : this.shares.length
            ? html`<ul class="item-list">
                ${this.shares.map(
                  (share) =>
                    html`<li class="item">
                      <div class="item__main">
                        <span class="item__title">${share.url}</span>
                        <span class="item__meta"
                          >${canEdit(share) ? t('cloudShareCanEdit') : t('cloudShareCanView')}${
                            share.has_password ? ` · ${t('cloudShareProtected')}` : ''
                          }${share.expires ? ` · ${share.expires}` : ''}</span
                        >
                      </div>
                      <nx-button size="sm" @click=${() => void this.copy(share.url)}
                        >${this.copied === share.url ? t('cloudShareCopied') : t('cloudShareCopy')}</nx-button
                      >
                      <nx-button
                        size="sm"
                        variant="ghost"
                        @click=${() => void this.removeShare(share)}
                        >${t('cloudShareRemove')}</nx-button
                      >
                    </li>`,
                )}
              </ul>`
            : html`<p class="panel__muted">${t('cloudShareNone')}</p>`
      }
      <nx-switch
        .checked=${this.draft.allowEdit}
        @nx-change=${(e: CustomEvent<{ checked: boolean }>) =>
          (this.draft = { ...this.draft, allowEdit: e.detail.checked })}
        >${t('cloudShareEdit')}</nx-switch
      >
      <nx-text-field
        type="password"
        label=${t('cloudSharePassword')}
        .value=${this.draft.password}
        @nx-input=${(e: CustomEvent<{ value: string }>) =>
          (this.draft = { ...this.draft, password: e.detail.value })}
      ></nx-text-field>
      <label class="field"
        >${t('cloudShareExpires')}
        <input
          type="date"
          .value=${this.draft.expires}
          @input=${(e: Event) =>
            (this.draft = { ...this.draft, expires: (e.target as HTMLInputElement).value })}
      /></label>
      <div class="panel__actions">
        <nx-button variant="primary" size="sm" @click=${() => void this.createShare()}
          >${t('cloudShareCreate')}</nx-button
        >
        <nx-button size="sm" variant="ghost" @click=${() => (this.sharing = undefined)}
          >${t('close')}</nx-button
        >
      </div>
    </section>`;
  }

  private renderDownloads() {
    if (!this.downloads?.length) return nothing;
    return html`<section class="panel" aria-labelledby="cloud-downloads">
      <h2 class="panel__title" id="cloud-downloads">${t('cloudDownloads')}</h2>
      <ul class="item-list">
        ${this.downloads.map(
          (download) =>
            html`<li class="item">
              <div class="item__main">
                <span class="item__title">${download.name}</span>
                <span class="item__meta">${formatBytes(download.size)}</span>
              </div>
              <nx-button
                size="sm"
                ?disabled=${!!this.uploading}
                @click=${() => void this.saveDownload(download)}
                >${t('cloudSaveDownload')}</nx-button
              >
            </li>`,
        )}
      </ul>
    </section>`;
  }
}

export function defineCloudApp(): void {
  defineElement('nexus-cloud-app', NexusCloudApp);
}
