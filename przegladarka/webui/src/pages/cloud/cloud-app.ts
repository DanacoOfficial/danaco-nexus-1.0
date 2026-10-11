import { html, LitElement, nothing } from 'lit';
import { purchaseUrl } from '../../assistant-errors.js';
import type { BrowserBridge, DownloadEntry, ServiceConfig } from '../../browser-bridge.js';
import { formatBytes, t, type StringKey } from '../../i18n.js';
import {
  canEdit,
  isEditable,
  joinPath,
  NexusCloud,
  parentPath,
  saveBlob,
  type CloudEntry,
  type CloudQuota,
  type CloudShare,
  type DeviceAccess,
  type FileVersion,
  type TrashItem,
} from '../../nexus-cloud.js';
import { defineElement, pageBridge } from '../../page.js';
import { authorizedFetch, ServiceError } from '../../services.js';
import { brandMark } from '../../brand-mark.js';
import { fileBadge } from '../../ui/file-badge.js';
import { icon } from '../../ui/icons.js';
import '../../ui/pane.css';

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

/** A text file open in the panel's editor; `base` is the SHA-256 of the version it started from. */
interface Editing {
  entry: CloudEntry;
  text: string;
  base: string;
  /** The cloud's newer version when a save found the file changed. */
  conflict?: string;
  saved?: boolean;
}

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
    editing: { state: true },
    actions: { state: true },
    renaming: { state: true },
    confirmDelete: { state: true },
    creatingFolder: { state: true },
    trashItems: { state: true },
    versions: { state: true },
    favorites: { state: true },
    moving: { state: true },
    device: { state: true },
    revealed: { state: true },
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
  declare editing: Editing | undefined;
  /** Path of the item whose actions (rename, versions, delete) are open. */
  declare actions: string | undefined;
  declare renaming: string | undefined;
  /** The drive panel: undefined closed, null open before access was issued. */
  declare device: DeviceAccess | null | undefined;
  /** The app password is shown only on request (it can still be copied). */
  declare revealed: boolean;
  /** Path of the item being moved to another folder. */
  declare moving: string | undefined;
  declare confirmDelete: string | undefined;
  declare creatingFolder: boolean;
  /** The trash while it is shown. */
  declare trashItems: TrashItem[] | undefined;
  /** The account's favourites while they are shown instead of the folder. */
  declare favorites: CloudEntry[] | undefined;
  /** Versions of a file while they are shown. */
  declare versions: { entry: CloudEntry; items: FileVersion[] } | undefined;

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
    this.creatingFolder = false;
    this.revealed = false;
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

  /** Opens a text file in the panel's editor: changes go straight to Nexus Cloud. */
  async edit(entry: CloudEntry) {
    this.clearError();
    try {
      const { text, sha256 } = await this.cloud.readText(entry.path);
      this.editing = { entry, text, base: sha256 };
    } catch (error) {
      this.fail(error);
    }
  }

  /** Saves the editor; `overwrite` replaces a version changed in the cloud meanwhile. */
  async saveEdit(overwrite = false) {
    const editing = this.editing!;
    this.clearError();
    try {
      const result = await this.cloud.saveText(
        editing.entry.path,
        editing.text,
        overwrite ? undefined : editing.base,
      );
      this.editing = result.saved
        ? { entry: editing.entry, text: editing.text, base: result.sha256, saved: true }
        : { ...editing, conflict: result.current, saved: false };
    } catch (error) {
      this.fail(error);
    }
  }

  /** Takes the cloud's newer version into the editor (local changes are dropped). */
  async loadNewer() {
    await this.edit(this.editing!.entry);
  }

  /** Opens or closes the actions of `entry`. */
  toggleActions(entry: CloudEntry) {
    this.actions = this.actions === entry.path ? undefined : entry.path;
    this.renaming = undefined;
    this.moving = undefined;
    this.confirmDelete = undefined;
  }

  async createFolder(name: string) {
    const clean = name.trim();
    if (!clean) return;
    this.clearError();
    try {
      await this.cloud.ensureFolder(joinPath(this.path, clean));
      this.creatingFolder = false;
      await this.load();
    } catch (error) {
      this.fail(error);
    }
  }

  async rename(entry: CloudEntry, name: string) {
    const clean = name.trim();
    if (!clean || clean === entry.name) {
      this.renaming = undefined;
      return;
    }
    this.clearError();
    try {
      await this.cloud.rename(entry.path, clean);
      this.renaming = undefined;
      this.actions = undefined;
      await this.reload();
    } catch (error) {
      this.fail(error);
    }
  }

  /** Downloads a folder with its contents as a ZIP archive. */
  async downloadZip(entry: CloudEntry) {
    this.clearError();
    try {
      this.saveFile(await this.cloud.zip([entry.path]), `${entry.name}.zip`);
      this.actions = undefined;
    } catch (error) {
      this.fail(error);
    }
  }

  /** Moves `entry` into the folder `destination` (a path like /Docs/2026). */
  async move(entry: CloudEntry, destination: string) {
    const folder = `/${destination.trim().replace(/^\/+|\/+$/g, '')}`;
    if (folder === parentPath(entry.path)) {
      this.moving = undefined;
      return;
    }
    this.clearError();
    try {
      await this.cloud.move([entry.path], folder);
      this.moving = undefined;
      this.actions = undefined;
      await this.reload();
    } catch (error) {
      this.fail(error);
    }
  }

  /** The first click asks, the second moves the item to the trash. */
  async deleteEntry(entry: CloudEntry) {
    if (this.confirmDelete !== entry.path) {
      this.confirmDelete = entry.path;
      return;
    }
    this.clearError();
    try {
      await this.cloud.remove([entry.path]);
      this.confirmDelete = undefined;
      this.actions = undefined;
      await this.reload();
    } catch (error) {
      this.fail(error);
    }
  }

  /** The open folder, or the search results when searching. */
  private async reload() {
    if (this.results) {
      await this.search(this.query);
    } else {
      await this.load();
    }
  }

  /** Issues WebDAV access of this computer (a new app password each time). */
  async issueDeviceAccess() {
    this.clearError();
    try {
      this.device = await this.cloud.deviceAccess();
    } catch (error) {
      if (error instanceof ServiceError && error.code === 'wymagana_synchronizacja_chmury') {
        this.error = 'cloudDeviceNeedsPlan';
        this.plansUrl = purchaseUrl(error);
      } else {
        this.fail(error);
      }
    }
  }

  async toggleFavorites() {
    if (this.favorites) {
      this.favorites = undefined;
      return;
    }
    this.clearError();
    try {
      this.favorites = await this.cloud.favorites();
    } catch (error) {
      this.fail(error);
    }
  }

  async setFavorite(entry: CloudEntry, favorite: boolean) {
    this.clearError();
    try {
      await this.cloud.setFavorite(entry.path, favorite);
      this.actions = undefined;
      if (this.favorites) this.favorites = await this.cloud.favorites();
      await this.reload();
    } catch (error) {
      this.fail(error);
    }
  }

  async showTrash() {
    if (this.trashItems) {
      this.trashItems = undefined;
      return;
    }
    this.clearError();
    try {
      this.trashItems = await this.cloud.trash();
    } catch (error) {
      this.fail(error);
    }
  }

  async restoreTrash(item: TrashItem) {
    this.clearError();
    try {
      await this.cloud.restoreTrash(item.id);
      this.trashItems = this.trashItems?.filter((entry) => entry.id !== item.id);
      await this.load();
    } catch (error) {
      this.fail(error);
    }
  }

  async showVersions(entry: CloudEntry) {
    this.clearError();
    try {
      this.versions = { entry, items: await this.cloud.versions(entry.path) };
      this.actions = undefined;
    } catch (error) {
      this.fail(error);
    }
  }

  async downloadVersion(version: FileVersion) {
    const { entry } = this.versions!;
    try {
      this.saveFile(await this.cloud.downloadVersion(entry.path, version.id), entry.name);
    } catch (error) {
      this.fail(error);
    }
  }

  async restoreVersion(version: FileVersion) {
    const { entry } = this.versions!;
    this.clearError();
    try {
      await this.cloud.restoreVersion(entry.path, version.id);
      this.versions = { entry, items: await this.cloud.versions(entry.path) };
      await this.load();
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
      return html`<section class="pane">
        <header class="pane-head">
          ${brandMark('cloud-mark')}
          <h1 class="pane-title">${t('cloudTitle')}</h1>
        </header>
        <p>${t('signedOut')}</p>
        <nx-button variant="primary" @click=${() => void this.bridge.startSignIn()}
          >${t('signIn')}</nx-button
        >
      </section>`;
    }
    const folder = this.path === '/' ? t('cloudTitle') : this.path.split('/').at(-1);
    const entries = this.favorites ?? this.results ?? this.items;
    return html`<section class="pane">
        <header class="pane-head">
          ${brandMark('cloud-mark')}
          <h1 class="pane-title">${folder}</h1>
        </header>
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
            @click=${() => (this.creatingFolder = !this.creatingFolder)}
            >${t('cloudNewFolder')}</nx-button
          >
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
            aria-pressed=${this.device !== undefined ? 'true' : 'false'}
            @click=${() => (this.device = this.device === undefined ? null : undefined)}
            >${t('cloudDevice')}</nx-button
          >
          <nx-button
            size="sm"
            variant="ghost"
            aria-pressed=${this.favorites ? 'true' : 'false'}
            @click=${() => void this.toggleFavorites()}
            >${t('cloudFavorites')}</nx-button
          >
          <nx-button
            size="sm"
            variant="ghost"
            aria-pressed=${this.trashItems ? 'true' : 'false'}
            @click=${() => void this.showTrash()}
            >${t('cloudTrash')}</nx-button
          >
          <nx-button
            size="sm"
            variant="ghost"
            @click=${() => void this.bridge.openUrl(`${this.config!.issuer}/m/cloud`)}
            >${t('cloudOpenPortal')}</nx-button
          >
        </div>
        ${
          this.creatingFolder
            ? html`<form
                class="inline-form"
                @submit=${(e: Event) => {
                  e.preventDefault();
                  const input = (e.target as HTMLFormElement).elements.namedItem(
                    'name',
                  ) as HTMLInputElement;
                  void this.createFolder(input.value);
                }}
              >
                <input
                  name="name"
                  aria-label=${t('cloudFolderName')}
                  placeholder=${t('cloudFolderName')}
                />
                <nx-button size="sm" type="submit">${t('cloudCreate')}</nx-button>
              </form>`
            : nothing
        }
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
                  ${
                    this.favorites
                      ? t('cloudFavoritesEmpty')
                      : this.results
                        ? t('cloudNoResults')
                        : t('cloudEmpty')
                  }
                </p>`
        }
        ${this.renderQuota()}
      </section>
      ${this.renderDevice()} ${this.renderEditor()} ${this.renderVersions()} ${this.renderSharing()}
      ${this.renderTrash()} ${this.renderDownloads()}`;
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
    const badge = fileBadge(entry.name);
    return html`<li class="item">
      <span
        class="item__icon"
        style="--pane-tile: ${entry.type === 'folder' ? 'var(--nexus-laguna-indigo)' : badge.colour}"
        aria-hidden="true"
        >${entry.type === 'folder' ? icon('collection') : badge.label}</span
      >
      <div class="item__main">
        <button class="link-button item__title" @click=${() => void this.open(entry)}>
          ${entry.name}
          ${entry.favorite ? html`<span class="item__favorite" aria-label=${t('cloudFavorites')}>★</span>` : nothing}
        </button>
        ${
          entry.type === 'file' && entry.size !== null
            ? html`<span class="item__meta">${formatBytes(entry.size)}</span>`
            : nothing
        }
      </div>
      ${
        isEditable(entry)
          ? html`<nx-button size="sm" variant="ghost" @click=${() => void this.edit(entry)}
              >${t('cloudEdit')}</nx-button
            >`
          : nothing
      }
      <nx-button size="sm" variant="ghost" @click=${() => void this.share(entry)}
        >${t('cloudShare')}</nx-button
      >
      <button
        type="button"
        class="link-button item__more"
        aria-label=${t('cloudMore', entry.name)}
        aria-expanded=${this.actions === entry.path ? 'true' : 'false'}
        @click=${() => this.toggleActions(entry)}
      >
        ⋯
      </button>
      ${this.actions === entry.path ? this.renderActions(entry) : nothing}
    </li>`;
  }

  private renderActions(entry: CloudEntry) {
    if (this.moving === entry.path) {
      return html`<form
        class="inline-form item__actions"
        @submit=${(e: Event) => {
          e.preventDefault();
          const input = (e.target as HTMLFormElement).elements.namedItem(
            'folder',
          ) as HTMLInputElement;
          void this.move(entry, input.value);
        }}
      >
        <input name="folder" aria-label=${t('cloudMoveTo')} .value=${parentPath(entry.path)} />
        <nx-button size="sm" type="submit">${t('cloudMove')}</nx-button>
      </form>`;
    }
    if (this.renaming === entry.path) {
      return html`<form
        class="inline-form item__actions"
        @submit=${(e: Event) => {
          e.preventDefault();
          const input = (e.target as HTMLFormElement).elements.namedItem(
            'name',
          ) as HTMLInputElement;
          void this.rename(entry, input.value);
        }}
      >
        <input name="name" aria-label=${t('cloudNewName')} .value=${entry.name} />
        <nx-button size="sm" type="submit">${t('cloudSave')}</nx-button>
      </form>`;
    }
    return html`<div class="item__actions" role="group" aria-label=${t('cloudMore', entry.name)}>
      <nx-button size="sm" variant="ghost" @click=${() => (this.renaming = entry.path)}
        >${t('cloudRename')}</nx-button
      >
      <nx-button size="sm" variant="ghost" @click=${() => (this.moving = entry.path)}
        >${t('cloudMove')}</nx-button
      >
      <nx-button
        size="sm"
        variant="ghost"
        @click=${() => void this.setFavorite(entry, !entry.favorite)}
        >${entry.favorite ? t('cloudUnfavorite') : t('cloudFavorite')}</nx-button
      >
      ${
        entry.type === 'file'
          ? html`<nx-button size="sm" variant="ghost" @click=${() => void this.showVersions(entry)}
              >${t('cloudVersions')}</nx-button
            >`
          : html`<nx-button size="sm" variant="ghost" @click=${() => void this.downloadZip(entry)}
              >${t('cloudDownloadZip')}</nx-button
            >`
      }
      <nx-button size="sm" variant="ghost" @click=${() => void this.deleteEntry(entry)}
        >${this.confirmDelete === entry.path ? t('cloudDeleteConfirm') : t('cloudDelete')}</nx-button
      >
    </div>`;
  }

  private renderDevice() {
    if (this.device === undefined) return nothing;
    const access = this.device;
    const row = (label: StringKey, value: string, shown = value) =>
      html`<div class="device__row">
        <span class="item__meta">${t(label)}</span>
        <code class="device__value">${shown}</code>
        <nx-button size="sm" variant="ghost" @click=${() => void this.copy(value)}
          >${this.copied === value ? t('cloudShareCopied') : t('cloudCopy')}</nx-button
        >
      </div>`;
    return html`<section class="panel" aria-labelledby="cloud-device">
      <h2 class="panel__title" id="cloud-device">${t('cloudDevice')}</h2>
      <p class="panel__muted">${t('cloudDeviceIntro')}</p>
      ${
        access
          ? html`${row('cloudDeviceAddress', access.webdav_url)}
              ${row('cloudDeviceLogin', access.login)}
              ${row(
                'cloudDevicePassword',
                access.haslo_aplikacji,
                this.revealed ? access.haslo_aplikacji : '••••••••••••',
              )}
              <nx-button size="sm" variant="ghost" @click=${() => (this.revealed = !this.revealed)}
                >${this.revealed ? t('cloudDeviceHide') : t('cloudDeviceShow')}</nx-button
              >
              <p class="panel__muted">${t('cloudDeviceWindows')}</p>
              <p class="panel__muted">${t('cloudDeviceLinux')}</p>`
          : html`<nx-button size="sm" @click=${() => void this.issueDeviceAccess()}
              >${t('cloudDeviceConnect')}</nx-button
            >`
      }
    </section>`;
  }

  private renderTrash() {
    const items = this.trashItems;
    if (!items) return nothing;
    return html`<section class="panel" aria-labelledby="cloud-trash">
      <h2 class="panel__title" id="cloud-trash">${t('cloudTrash')}</h2>
      ${
        items.length
          ? html`<ul class="item-list">
              ${items.map(
                (item) =>
                  html`<li class="item">
                    <div class="item__main">
                      <span class="item__title"
                        >${item.type === 'folder' ? '📁' : '📄'} ${item.name}</span
                      >
                      <span class="item__meta">${item.original}</span>
                    </div>
                    <nx-button
                      size="sm"
                      variant="ghost"
                      @click=${() => void this.restoreTrash(item)}
                      >${t('cloudRestore')}</nx-button
                    >
                  </li>`,
              )}
            </ul>`
          : html`<p class="panel__muted">${t('cloudTrashEmpty')}</p>`
      }
    </section>`;
  }

  private renderVersions() {
    const versions = this.versions;
    if (!versions) return nothing;
    return html`<section class="panel" aria-labelledby="cloud-versions">
      <h2 class="panel__title" id="cloud-versions">
        ${t('cloudVersions')}: ${versions.entry.name}
      </h2>
      ${
        versions.items.length
          ? html`<ul class="item-list">
              ${versions.items.map(
                (version) =>
                  html`<li class="item">
                    <div class="item__main">
                      <span class="item__title"
                        >${version.modified ? new Date(version.modified).toLocaleString() : version.id}</span
                      >
                      ${
                        version.size === null
                          ? nothing
                          : html`<span class="item__meta">${formatBytes(version.size)}</span>`
                      }
                    </div>
                    <nx-button
                      size="sm"
                      variant="ghost"
                      @click=${() => void this.downloadVersion(version)}
                      >${t('cloudDownload')}</nx-button
                    >
                    <nx-button
                      size="sm"
                      variant="ghost"
                      @click=${() => void this.restoreVersion(version)}
                      >${t('cloudRestore')}</nx-button
                    >
                  </li>`,
              )}
            </ul>`
          : html`<p class="panel__muted">${t('cloudVersionsEmpty')}</p>`
      }
      <nx-button size="sm" variant="ghost" @click=${() => (this.versions = undefined)}
        >${t('close')}</nx-button
      >
    </section>`;
  }

  private renderEditor() {
    const editing = this.editing;
    if (!editing) return nothing;
    return html`<section class="panel" aria-labelledby="cloud-edit">
      <h2 class="panel__title" id="cloud-edit">${editing.entry.name}</h2>
      ${
        editing.conflict !== undefined
          ? html`<nx-alert tone="warning" heading=${t('cloudConflict')}>
              <nx-button size="sm" @click=${() => void this.loadNewer()}
                >${t('cloudLoadNewer')}</nx-button
              >
              <nx-button size="sm" variant="ghost" @click=${() => void this.saveEdit(true)}
                >${t('cloudOverwrite')}</nx-button
              >
            </nx-alert>`
          : nothing
      }
      <textarea
        class="editor"
        aria-label=${t('cloudEditorLabel', editing.entry.name)}
        .value=${editing.text}
        @input=${(e: Event) =>
          (this.editing = {
            ...editing,
            text: (e.target as HTMLTextAreaElement).value,
            saved: false,
          })}
      ></textarea>
      <div class="panel__actions">
        <nx-button variant="primary" size="sm" @click=${() => void this.saveEdit()}
          >${t('cloudSave')}</nx-button
        >
        <nx-button size="sm" variant="ghost" @click=${() => (this.editing = undefined)}
          >${t('close')}</nx-button
        >
        ${editing.saved ? html`<span class="panel__muted" role="status">${t('cloudSaved')}</span>` : nothing}
      </div>
    </section>`;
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
