/** After this long in the background the app asks for the fingerprint or face again. */
export const LOCK_GRACE_MS = 30_000;

/**
 * When the biometric lock applies: at the start of the app and when it returns from the background after
 * more than the grace period. Short trips (a permission dialog, the share sheet) do not lock it.
 */
export class LockPolicy {
  private leftAt: number | null = null;
  locked: boolean;

  constructor(
    private readonly enabled: () => boolean,
    private readonly now: () => number = Date.now,
    private readonly graceMs = LOCK_GRACE_MS,
  ) {
    this.locked = enabled();
  }

  onBackground(): void {
    this.leftAt ??= this.now();
  }

  /** Returns true when the app is locked after coming back. */
  onForeground(): boolean {
    const left = this.leftAt;
    this.leftAt = null;
    if (this.enabled() && left !== null && this.now() - left > this.graceMs) this.locked = true;
    if (!this.enabled()) this.locked = false;
    return this.locked;
  }

  unlock(): void {
    this.locked = false;
  }

  /** Called when the person switches the lock on or off in the settings. */
  refresh(): void {
    if (!this.enabled()) this.locked = false;
  }
}
