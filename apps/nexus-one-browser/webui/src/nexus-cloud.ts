// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/nexus-cloud.ts
// Responsibility:   Implements nexus-cloud.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { nexusError } from './nexus-chat.js';

/** A file or folder of the user's Nexus Cloud (`/api/cloud/*`, Nexus contract §3). */
export interface CloudEntry {
  path: string;
  name: string;
  type: 'file' | 'folder';
  size: number | null;
  modified: string | null;
  mime: string | null;
  shared_link: boolean;
  /** Marked as a favourite in Nexus (the same favourites as the Nexus app). */
  favorite?: boolean;
}

export interface CloudListing {
  path: string;
  entries: CloudEntry[];
}

/** Storage of the account in bytes; `available` is null without a plan limit. */
export interface CloudQuota {
  used: number | null;
  available: number | null;
}

/** A public link to a file or folder (external sharing, ADR-0041). */
export interface CloudShare {
  id: string;
  url: string;
  expires: string | null;
  has_password: boolean;
  /** People with the link may change the file or folder (Nexus contract, link with editing). */
  edycja?: boolean;
  /** Nextcloud permission bits; older Nexus versions answer only these. */
  permissions?: number;
}

export interface NewShare {
  path: string;
  allowEdit: boolean;
  password?: string;
  /** ISO date (YYYY-MM-DD). */
  expires?: string;
}

/** Nextcloud permission bits above read: a link with any of them lets people change files. */
const READ_ONLY = 1;

export function canEdit(share: CloudShare): boolean {
  return share.edycja ?? ((share.permissions ?? READ_ONLY) & ~READ_ONLY) !== 0;
}

/** Nexus accepts up to 100 MB in one request; larger files go in chunks like the Nexus app. */
export const CHUNK_SIZE = 10 * 1024 * 1024;

export function joinPath(folder: string, name: string): string {
  return `${folder.replace(/\/+$/, '')}/${name}`.replace(/^\/*/, '/');
}

export function parentPath(path: string): string {
  const parts = path.split('/').filter(Boolean);
  parts.pop();
  return `/${parts.join('/')}`;
}

/** Files the Cloud panel edits as text; others open in the Nexus app or download. */
const TEXT_EXTENSIONS =
  /\.(txt|md|markdown|csv|tsv|json|xml|ya?ml|ini|log|html?|css|js|ts|sql|sh)$/i;
const MAX_EDITABLE_BYTES = 2 * 1024 * 1024;

export function isEditable(entry: CloudEntry): boolean {
  return (
    entry.type === 'file' &&
    (entry.size ?? 0) <= MAX_EDITABLE_BYTES &&
    (TEXT_EXTENSIONS.test(entry.name) || (entry.mime ?? '').startsWith('text/'))
  );
}

/** SHA-256 of the UTF-8 text in hex: the version mark Nexus compares on save. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Saves `blob` on the computer as a download named `name`. */
export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** WebDAV access of this device to the account's files (Nexus contract, E2). */
export interface DeviceAccess {
  webdav_url: string;
  login: string;
  haslo_aplikacji: string;
}

/** An item of the cloud's trash (`GET /api/cloud/kosz`), newest deletion first. */
export interface TrashItem {
  id: string;
  name: string;
  /** Where it was, relative to the account's files. */
  original: string;
  type: 'file' | 'folder';
  size: number | null;
  /** Unix seconds of the deletion. */
  deleted: number | null;
}

/** A previous version of a file (`GET /api/cloud/wersje`), newest first. */
export interface FileVersion {
  id: string;
  modified: string | null;
  size: number | null;
}

/** Client of the Nexus file API over a fetch that adds the account's token. */
export class NexusCloud {
  constructor(
    private readonly fetchImpl: typeof fetch,
    private readonly api: string,
  ) {}

  list(path: string) {
    return this.json<CloudListing>('GET', `/api/cloud/lista?${new URLSearchParams({ path })}`);
  }

  quota() {
    return this.json<CloudQuota>('GET', '/api/cloud/miejsce');
  }

  search(q: string) {
    return this.json<CloudEntry[]>('GET', `/api/cloud/szukaj?${new URLSearchParams({ q })}`);
  }

  /** Recently changed files, newest first (the root folder and its search index have no other order). */
  async recent(limit: number): Promise<CloudEntry[]> {
    const { entries } = await this.list('/');
    return entries
      .filter((entry) => entry.type === 'file' && entry.modified)
      .sort((a, b) => b.modified!.localeCompare(a.modified!))
      .slice(0, limit);
  }

  async download(path: string): Promise<Blob> {
    const response = await this.send('GET', `/api/cloud/pobierz?${new URLSearchParams({ path })}`);
    return response.blob();
  }

  shares(path: string) {
    return this.json<CloudShare[]>(
      'GET',
      `/api/cloud/udostepnienia?${new URLSearchParams({ path })}`,
    );
  }

  createShare(share: NewShare) {
    return this.json<CloudShare>('POST', '/api/cloud/udostepnienia', {
      path: share.path,
      allow_edit: share.allowEdit,
      ...(share.password ? { password: share.password } : {}),
      ...(share.expires ? { expires: share.expires } : {}),
    });
  }

  async deleteShare(id: string): Promise<void> {
    await this.send('DELETE', `/api/cloud/udostepnienia/${encodeURIComponent(id)}`);
  }

  /** Uploads `file` as `target`: one request when small, in chunks otherwise. */
  async upload(file: File, target: string, chunkSize = CHUNK_SIZE): Promise<void> {
    const query = new URLSearchParams({ path: target });
    if (file.size <= chunkSize) {
      await this.send('PUT', `/api/cloud/plik?${query}`, file);
      return;
    }
    const { upload_id: id } = await this.json<{ upload_id: string }>(
      'POST',
      '/api/cloud/przesylanie',
      {
        path: target,
      },
    );
    const base = `/api/cloud/przesylanie/${encodeURIComponent(id)}`;
    try {
      for (let start = 0, part = 1; start < file.size; start += chunkSize, part += 1) {
        await this.send('PUT', `${base}/${part}?${query}`, file.slice(start, start + chunkSize));
      }
      await this.send('POST', `${base}/zakoncz`, {
        path: target,
        size: file.size,
        mtime: Math.floor(file.lastModified / 1000),
      });
    } catch (error) {
      await this.send('DELETE', base).catch(() => undefined);
      throw error;
    }
  }

  /**
   * A new app password for this device's WebDAV access (the account's files as a network drive);
   * the previous password of this device stops working.
   */
  deviceAccess() {
    return this.json<DeviceAccess>('POST', '/api/nexus-one/chmura/dostep');
  }

  favorites() {
    return this.json<CloudEntry[]>('GET', '/api/cloud/ulubione');
  }

  async setFavorite(path: string, favorite: boolean): Promise<void> {
    await this.send('POST', '/api/cloud/ulubione', { path, favorite });
  }

  async rename(path: string, name: string): Promise<void> {
    await this.send('POST', '/api/cloud/zmien-nazwe', { path, name });
  }

  /** A ZIP archive of files and folders (folders with their contents). */
  async zip(paths: string[]): Promise<Blob> {
    return (await this.send('POST', '/api/cloud/zip', { paths })).blob();
  }

  /** Moves files and folders into the folder `destination`. */
  async move(paths: string[], destination: string): Promise<void> {
    await this.send('POST', '/api/cloud/przenies', { paths, destination });
  }

  /** Moves files and folders to the cloud's trash. */
  async remove(paths: string[]): Promise<void> {
    await this.send('POST', '/api/cloud/usun', { paths });
  }

  trash() {
    return this.json<TrashItem[]>('GET', '/api/cloud/kosz');
  }

  async restoreTrash(id: string): Promise<void> {
    await this.send('POST', '/api/cloud/kosz/przywroc', { id });
  }

  versions(path: string) {
    return this.json<FileVersion[]>('GET', `/api/cloud/wersje?${new URLSearchParams({ path })}`);
  }

  async downloadVersion(path: string, version: string): Promise<Blob> {
    const query = new URLSearchParams({ path, version });
    return (await this.send('GET', `/api/cloud/wersje/pobierz?${query}`)).blob();
  }

  /** Brings back a version; the current content stays as a version too. */
  async restoreVersion(path: string, version: string): Promise<void> {
    await this.send('POST', '/api/cloud/wersje/przywroc', { path, version });
  }

  /** Creates the folder `path`; an existing folder is fine. */
  async ensureFolder(path: string): Promise<void> {
    const response = await this.fetchImpl(`${this.api}/api/cloud/folder`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path }),
    });
    if (!response.ok && response.status !== 409) throw await nexusError(response);
  }

  /**
   * Hands Cloud files to a conversation of the assistant with `text` (Nexus imports them as the
   * conversation's files); without `conversationId` Nexus starts a new conversation.
   */
  toConversation(paths: string[], text: string, conversationId?: string) {
    return this.json<{ conversation_id: string; run_id: string | null }>(
      'POST',
      '/api/cloud/do-rozmowy',
      { paths, text, send: true, ...(conversationId ? { conversation_id: conversationId } : {}) },
    );
  }

  /** Text of a file and the SHA-256 of what was read (the base of a later save). */
  async readText(path: string): Promise<{ text: string; sha256: string }> {
    const text = await (await this.download(path)).text();
    return { text, sha256: await sha256Hex(text) };
  }

  /**
   * Saves `text` over the file read as `baseSha256`. When the file changed in the cloud since,
   * nothing is written and the cloud's version comes back; without a base it is overwritten.
   */
  async saveText(
    path: string,
    text: string,
    baseSha256?: string,
  ): Promise<{ saved: true; sha256: string } | { saved: false; current: string }> {
    const response = await this.fetchImpl(
      `${this.api}/api/cloud/plik?${new URLSearchParams({ path })}`,
      {
        method: 'PUT',
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          ...(baseSha256 ? { 'if-match': baseSha256 } : {}),
        },
        body: new Blob([text]),
      },
    );
    if (response.status === 412) {
      const conflict = (await response.json()) as { wersja_serwera?: string | null };
      return { saved: false, current: conflict.wersja_serwera ?? '' };
    }
    if (!response.ok) throw await nexusError(response);
    return { saved: true, sha256: await sha256Hex(text) };
  }

  private async json<T>(method: string, path: string, body?: unknown): Promise<T> {
    return (await (await this.send(method, path, body)).json()) as T;
  }

  private async send(method: string, path: string, body?: unknown): Promise<Response> {
    const isBlob = body instanceof Blob;
    const response = await this.fetchImpl(`${this.api}${path}`, {
      method,
      headers: body === undefined || isBlob ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : isBlob ? body : JSON.stringify(body),
    });
    if (!response.ok) throw await nexusError(response);
    return response;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
