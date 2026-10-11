import {
  type JmapClient,
  type LedgerEntry,
  type UploadedBlob,
  type UploadLedger,
  uploadFile,
  UploadTooLargeError,
} from '@nexus-mail/jmap-client';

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

/** Uploads of the open composer: progress per file, retry after a failure, cancel while running. */
export class UploadQueue {
  private jobs: UploadJob[] = [];
  private readonly listeners = new Set<() => void>();
  private readonly controllers = new Map<string, AbortController>();
  private readonly callbacks = new Map<string, (uploaded: UploadedFile) => void>();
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

  /** Starts uploading; `onDone` receives the stored blob when the server has the whole file. */
  add(file: File, onDone: (uploaded: UploadedFile) => void): string {
    this.sequence += 1;
    const id = `upload-${String(this.sequence)}`;
    this.jobs = [...this.jobs, { id, file, state: 'uploading', loaded: 0, total: file.size, problem: null }];
    this.callbacks.set(id, onDone);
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
    this.jobs = this.jobs.filter((job) => job.id !== id);
    for (const listener of this.listeners) listener();
  }

  private async run(id: string): Promise<void> {
    const job = this.jobs.find((entry) => entry.id === id);
    if (!job) return;
    const controller = new AbortController();
    this.controllers.set(id, controller);
    this.change(id, { state: 'uploading', loaded: 0, problem: null });
    try {
      const stored = await uploadFile(this.client, this.accountId, job.file, {
        signal: controller.signal,
        ...(this.ledger ? { ledger: this.ledger } : {}),
        onProgress: (progress) => {
          this.change(id, { loaded: progress.loaded, total: progress.total });
        },
      });
      if (controller.signal.aborted) return;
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
