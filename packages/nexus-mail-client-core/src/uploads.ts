// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/uploads.ts
// Responsibility:   Implements uploads.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type JmapClient,
  type LedgerEntry,
  type UploadedBlob,
  type UploadLedger,
  uploadFile,
  UploadTooLargeError,
} from '@nexus-mail/jmap-client';

import type { LocalBlobs } from './local-blobs.js';

export type UploadState = 'uploading' | 'done' | 'failed';

export interface UploadJob {
  id: string;
  file: File;
  state: UploadState;
  loaded: number;
  total: number;
  /** Why it failed: the file is above the server's limit, or the transfer broke (it can be retried). */
  problem: 'too-large' | 'failed' | null;
}

export interface UploadedFile extends UploadedBlob {
  name: string;
}

const LEDGER_PREFIX = 'nm-upload:';

/** Chunks already stored for a file, kept in the browser so an interrupted upload resumes after a reload. */
export function browserLedger(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): UploadLedger {
  return {
    get: (key) => {
      try {
        const stored = storage.getItem(LEDGER_PREFIX + key);
        return Promise.resolve(stored ? (JSON.parse(stored) as LedgerEntry) : null);
      } catch {
        return Promise.resolve(null);
      }
    },
    set: (key, entry) => {
      try {
        storage.setItem(LEDGER_PREFIX + key, JSON.stringify(entry));
      } catch {
        // Without storage the upload still works; it just cannot resume after a reload.
      }
      return Promise.resolve();
    },
    delete: (key) => {
      try {
        storage.removeItem(LEDGER_PREFIX + key);
      } catch {
        // Nothing to clean when storage is unavailable.
      }
      return Promise.resolve();
    },
  };
}

/** Chunks stored for files of one open window, kept in memory: an upload interrupted by the network continues there. */
export function memoryLedger(): UploadLedger {
  const entries = new Map<string, LedgerEntry>();
  return {
    get: (key) => Promise.resolve(entries.get(key) ?? null),
    set: (key, entry) => {
      // A copy made by hand: a phone engine may lack `structuredClone`.
      entries.set(key, { chunkSize: entry.chunkSize, blobIds: [...entry.blobIds] });
      return Promise.resolve();
    },
    delete: (key) => {
      entries.delete(key);
      return Promise.resolve();
    },
  };
}

/** Uploads of the open composer: progress per file, retry after a failure, cancel while running. */
export class UploadQueue {
  private jobs: UploadJob[] = [];
  private readonly listeners = new Set<() => void>();
  private readonly controllers = new Map<string, AbortController>();
  private readonly callbacks = new Map<string, (uploaded: UploadedFile) => void>();
  private readonly locals = new Map<string, { blobs: LocalBlobs; only: boolean }>();
  private sequence = 0;

  constructor(
    private readonly client: JmapClient,
    private readonly accountId: string,
    private readonly ledger?: UploadLedger,
  ) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly snapshot = (): readonly UploadJob[] => this.jobs;

  private change(id: string, patch: Partial<UploadJob>): void {
    this.jobs = this.jobs.map((job) => (job.id === id ? { ...job, ...patch } : job));
    for (const listener of this.listeners) listener();
  }

  /**
   * Starts uploading; `onDone` receives the stored blob when the server has the whole file. With `local` the bytes are
   * also kept on this device; with `local.only` (the message is to be encrypted) they are not uploaded at all and
   * `onDone` receives a local id instead of a blob id (see `LocalBlobs`).
   */
  add(file: File, onDone: (uploaded: UploadedFile) => void, local?: { blobs: LocalBlobs; only: boolean }): string {
    this.sequence += 1;
    const id = `upload-${String(this.sequence)}`;
    this.jobs = [...this.jobs, { id, file, state: 'uploading', loaded: 0, total: file.size, problem: null }];
    this.callbacks.set(id, onDone);
    if (local) this.locals.set(id, local);
    void this.run(id);
    return id;
  }

  retry(id: string): void {
    if (this.jobs.find((job) => job.id === id)?.state === 'failed') void this.run(id);
  }

  /** Stops a running upload and forgets the file. */
  remove(id: string): void {
    this.controllers.get(id)?.abort();
    this.controllers.delete(id);
    this.callbacks.delete(id);
    this.locals.delete(id);
    this.jobs = this.jobs.filter((job) => job.id !== id);
    for (const listener of this.listeners) listener();
  }

  private async run(id: string): Promise<void> {
    const job = this.jobs.find((entry) => entry.id === id);
    if (!job) return;
    const controller = new AbortController();
    this.controllers.set(id, controller);
    this.change(id, { state: 'uploading', loaded: 0, problem: null });
    const local = this.locals.get(id);
    try {
      if (local?.only) {
        // To be encrypted: nothing goes to the server, the bytes wait here for the encrypted message.
        const bytes = new Uint8Array(await job.file.arrayBuffer());
        const blobId = local.blobs.add(bytes);
        this.change(id, { state: 'done', loaded: job.file.size });
        this.callbacks.get(id)?.({
          blobId,
          type: job.file.type || 'application/octet-stream',
          size: bytes.length,
          name: job.file.name,
        });
        this.remove(id);
        return;
      }
      const stored = await uploadFile(this.client, this.accountId, job.file, {
        signal: controller.signal,
        ...(this.ledger ? { ledger: this.ledger } : {}),
        onProgress: (progress) => {
          this.change(id, { loaded: progress.loaded, total: progress.total });
        },
      });
      if (controller.signal.aborted) return;
      // The bytes are kept as well, so that encrypting the message later needs no download.
      if (local) local.blobs.remember(stored.blobId, new Uint8Array(await job.file.arrayBuffer()));
      this.change(id, { state: 'done', loaded: job.file.size });
      this.callbacks.get(id)?.({ ...stored, name: job.file.name });
      this.remove(id);
    } catch (error) {
      if (controller.signal.aborted) return;
      this.change(id, {
        state: 'failed',
        problem: error instanceof UploadTooLargeError ? 'too-large' : 'failed',
      });
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
