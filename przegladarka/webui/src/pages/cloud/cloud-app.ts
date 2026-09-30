import { html, LitElement, nothing } from 'lit';
import { Upload } from 'tus-js-client';
import type { BrowserBridge, DownloadEntry, ServiceConfig } from '../../browser-bridge.js';
import { formatBytes, t, type StringKey } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import { cloudClient, ServiceError, unwrap } from '../../services.js';

interface CloudNode {
  id: string;
  kind: 'folder' | 'file';
  name: string;
  size: number;
  scanStatus: string | null;
}

interface Folder {
  id: string;
  name: string;
}

/** Nexus Cloud side panel (PRD CL-09): browse, open and upload files of the signed-in account. */
export class NexusCloudApp extends LitElement {
  static override properties = {
    config: { state: true },
    path: { state: true },
    items: { state: true },
    usage: { state: true },
    uploading: { state: true },
    error: { state: true },
    downloads: { state: true },
  };

  declare downloads: DownloadEntry[] | undefined;

  declare config: ServiceConfig | undefined;
  declare path: Folder[];
  declare items: CloudNode[] | undefined;
  declare usage: { bytesUsed: number; quotaBytes: number } | undefined;
  declare uploading: string | undefined;
  declare error: StringKey | undefined;

  bridge: BrowserBridge = pageBridge();
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis);
  /** tus implementation; tests replace it. */
  uploadFactory: (
    file: File,
    options: ConstructorParameters<typeof Upload>[1],
  ) => { start(): void } = (file, options) => new Upload(file, options);

  constructor() {
    super();
    this.path = [];
  }

  protected override createRenderRoot() {
    return this;
  }

  private get client() {
    return cloudClient(this.config!, this.bridge, this.fetchImpl);
  }

  override async connectedCallback() {
    super.connectedCallback();
    try {
      this.config = await this.bridge.getServiceConfig();
      if (this.config.signedIn) await Promise.all([this.openRoot(), this.loadDownloads()]);
    } catch (error) {
      this.fail(error);
    }
  }

  private fail(error: unknown) {
    this.error =
      error instanceof ServiceError
        ? error.code === 'network_error'
          ? 'offline'
          : error.code === 'quota_exceeded'
            ? 'cloudQuota'
            : 'errorTitle'
        : 'errorTitle';
  }

  async openRoot() {
    const root = await unwrap(this.client.GET('/v1/nodes/root'));
    this.path = [{ id: root.id, name: t('cloudTitle') }];
    await this.load();
  }

  async load() {
    this.error = undefined;
    try {
      const folder = this.path.at(-1)!;
      const [children, usage] = await Promise.all([
        unwrap(this.client.GET('/v1/nodes/{id}/children', { params: { path: { id: folder.id } } })),
        unwrap(this.client.GET('/v1/usage')),
      ]);
      this.items = children.items as CloudNode[];
      this.usage = usage;
    } catch (error) {
      this.fail(error);
    }
  }

  async open(node: CloudNode) {
    if (node.kind === 'folder') {
      this.path = [...this.path, { id: node.id, name: node.name }];
      await this.load();
      return;
    }
    try {
      const link = await unwrap(
        this.client.POST('/v1/files/{id}/link', {
          params: { path: { id: node.id }, query: { disposition: 'inline' } } as never,
        }),
      );
      await this.bridge.openUrl((link as { url: string }).url);
    } catch (error) {
      this.fail(error);
    }
  }

  async up() {
    if (this.path.length < 2) return;
    this.path = this.path.slice(0, -1);
    await this.load();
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
      this.upload([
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
   * as a JSON file in the open folder. Bookmarks, passwords and history are kept by Nexus Sync.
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
      this.upload([
        new File([JSON.stringify(backup, null, 2)], `nexus-one-backup-${stamp}.json`, {
          type: 'application/json',
        }),
      ]);
    } catch (error) {
      this.fail(error);
    }
  }

  upload(files: FileList | File[] | null) {
    if (!files?.length) return;
    const parent = this.path.at(-1)!;
    const queue = [...files];
    const next = () => {
      const file = queue.shift();
      if (!file) {
        this.uploading = undefined;
        void this.load();
        return;
      }
      this.uploading = file.name;
      this.uploadFactory(file, {
        endpoint: `${this.config!.cloudApi}/v1/uploads`,
        chunkSize: 32 * 1024 * 1024,
        metadata: {
          filename: file.name,
          filetype: file.type || 'application/octet-stream',
          parentId: parent.id,
        },
        onBeforeRequest: async (request) => {
          request.setHeader('Authorization', `Bearer ${await this.bridge.getAccessToken('cloud')}`);
        },
        onError: (error) => {
          this.uploading = undefined;
          this.fail(
            error.message.includes('quota')
              ? new ServiceError('quota_exceeded', 413, error.message)
              : error,
          );
        },
        onSuccess: next,
      }).start();
    };
    next();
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
    const folder = this.path.at(-1);
    return html`<section class="panel">
        <h1 class="panel__title">${folder?.name || t('cloudTitle')}</h1>
        <div class="panel__actions">
          ${this.path.length > 1 ? html`<nx-button size="sm" variant="ghost" @click=${() => void this.up()}>${t('cloudBack')}</nx-button>` : nothing}
          <label class="nx-button" data-variant="secondary" data-size="sm">
            <span class="nx-button__label">${t('cloudUpload')}</span>
            <input
              type="file"
              multiple
              hidden
              aria-label=${t('cloudUpload')}
              @change=${(e: Event) => this.upload((e.target as HTMLInputElement).files)}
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
            @click=${() => void this.bridge.openUrl(`${this.config!.portalOrigin}/cloud/`)}
            >${t('cloudOpenPortal')}</nx-button
          >
        </div>
        ${this.uploading ? html`<nx-progress label=${t('cloudUploading', this.uploading)}></nx-progress>` : nothing}
        ${this.error ? html`<nx-alert tone="danger" heading=${t('errorTitle')}>${t(this.error)}<nx-button size="sm" @click=${() => void this.load()}>${t('retry')}</nx-button></nx-alert>` : nothing}
        ${
          this.items === undefined
            ? this.error
              ? nothing
              : html`<nx-spinner label=${t('loading')}></nx-spinner>`
            : this.items.length
              ? html`<ul class="item-list">
                  ${this.items.map(
                    (node) =>
                      html`<li class="item">
                        <div class="item__main">
                          <button
                            class="link-button item__title"
                            @click=${() => void this.open(node)}
                          >
                            ${node.kind === 'folder' ? '📁' : '📄'} ${node.name}
                          </button>
                          ${node.kind === 'file' ? html`<span class="item__meta">${formatBytes(node.size)}</span>` : nothing}
                        </div>
                      </li>`,
                  )}
                </ul>`
              : html`<p class="panel__muted">${t('cloudEmpty')}</p>`
        }
        ${this.usage ? html`<p class="panel__muted">${t('cloudUsage', formatBytes(this.usage.bytesUsed), formatBytes(this.usage.quotaBytes))}</p>` : nothing}
      </section>
      ${
        this.downloads?.length
          ? html`<section class="panel" aria-labelledby="cloud-downloads">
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
            </section>`
          : nothing
      }`;
  }
}

export function defineCloudApp(): void {
  defineElement('nexus-cloud-app', NexusCloudApp);
}
