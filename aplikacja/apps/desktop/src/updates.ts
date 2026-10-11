export type UpdateStatus =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'up-to-date' }
  | { kind: 'available'; version: string }
  | { kind: 'installing'; version: string }
  | { kind: 'failed' };

/** The update found by the updater plugin: signed by the release key, verified before it is installed. */
export interface FoundUpdate {
  version: string;
  downloadAndInstall: () => Promise<void>;
}

export interface UpdatePorts {
  check: () => Promise<FoundUpdate | null>;
  relaunch: () => Promise<void>;
}

export class UpdateService {
  private found: FoundUpdate | null = null;
  private current: UpdateStatus = { kind: 'idle' };
  private readonly listeners = new Set<(status: UpdateStatus) => void>();

  constructor(private readonly ports: UpdatePorts) {}

  get status(): UpdateStatus {
    return this.current;
  }

  subscribe(listener: (status: UpdateStatus) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private set(status: UpdateStatus): void {
    this.current = status;
    for (const listener of this.listeners) listener(status);
  }

  async check(): Promise<void> {
    this.set({ kind: 'checking' });
    try {
      this.found = await this.ports.check();
      this.set(this.found ? { kind: 'available', version: this.found.version } : { kind: 'up-to-date' });
    } catch {
      this.found = null;
      this.set({ kind: 'failed' });
    }
  }

  /** Downloads the update found by the last check, installs it and restarts the app. */
  async install(): Promise<void> {
    const update = this.found;
    if (!update) return;
    this.set({ kind: 'installing', version: update.version });
    try {
      await update.downloadAndInstall();
      await this.ports.relaunch();
    } catch {
      this.set({ kind: 'failed' });
    }
  }
}
