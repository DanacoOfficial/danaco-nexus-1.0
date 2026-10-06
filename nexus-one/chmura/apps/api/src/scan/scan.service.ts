import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { and, asc, eq, lt } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import type { Logger } from 'pino';
import type { CloudConfig } from '../config.js';
import { AccountKeysService } from '../crypto/account-keys.service.js';
import { openRange, sealedRange } from '../crypto/segment-cipher.js';
import { DATABASE, type Database } from '../database/db.js';
import { fileVersions } from '../database/schema.js';
import { ObjectStore } from '../storage/object-store.js';
import { clamavScan, type ScanVerdict } from './clamav.js';

export const SCAN_LOGGER = Symbol('SCAN_LOGGER');
export type Scanner = (content: AsyncIterable<Uint8Array>) => Promise<ScanVerdict>;
export const SCANNER = Symbol('SCANNER');

export function clamavScanner(config: CloudConfig): Scanner {
  return (content) => clamavScan(config.CLAMAV_HOST, config.CLAMAV_PORT, content);
}

/**
 * Antivirus scanning of uploaded versions. A version is downloadable only once scanned clean (or
 * marked unscanned when larger than the scanner accepts); infected files stay blocked. Scans run
 * right after an upload; versions left pending by a restarted replica are picked up by `sweep`.
 */
@Injectable()
export class ScanService implements OnApplicationShutdown {
  private readonly queue: string[] = [];
  private running = 0;
  private idle: (() => void)[] = [];
  private stopped = false;

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(SCANNER) private readonly scanner: Scanner,
    @Inject(SCAN_LOGGER) private readonly logger: Logger,
    private readonly store: ObjectStore,
    private readonly keys: AccountKeysService,
  ) {}

  enqueue(versionId: string): void {
    this.queue.push(versionId);
    this.pump();
  }

  private pump(): void {
    while (!this.stopped && this.running < 2 && this.queue.length > 0) {
      const versionId = this.queue.shift()!;
      this.running += 1;
      void this.scan(versionId)
        .catch((error: unknown) =>
          this.logger.error({ err: error, versionId }, 'scan failed; the sweep will retry'),
        )
        .finally(() => {
          this.running -= 1;
          this.pump();
          if (this.running === 0 && this.queue.length === 0)
            for (const resolve of this.idle.splice(0)) resolve();
        });
    }
  }

  /** Resolves when no scan is queued or running (tests and graceful shutdown). */
  settled(): Promise<void> {
    if (this.running === 0 && this.queue.length === 0) return Promise.resolve();
    return new Promise((resolve) => this.idle.push(resolve));
  }

  async onApplicationShutdown(): Promise<void> {
    this.stopped = true;
    this.queue.length = 0;
    await this.settled();
  }

  async scan(versionId: string): Promise<void> {
    const [version] = await this.db
      .select()
      .from(fileVersions)
      .where(and(eq(fileVersions.id, versionId), eq(fileVersions.scanStatus, 'pending')));
    if (!version) return;
    const key = await this.keys.dataKey(version.accountId);
    const context = {
      key,
      noncePrefix: version.noncePrefix,
      objectKey: version.objectKey,
      size: version.size,
    };
    const hash = createHash('sha256');
    const range = sealedRange(version.size, 0, Math.max(0, version.size - 1));
    const sealed = await this.store.read(version.objectKey);
    const plaintext = (
      version.size === 0 ? (async function* () {})() : openRange(context, range, sealed)
    )[Symbol.asyncIterator]();
    // The scanner may stop reading early (size limit); the hash still covers every byte, so the
    // shared iterator is drained after the scanner lets go of it.
    const forScanner = {
      async *[Symbol.asyncIterator]() {
        for (;;) {
          const next = await plaintext.next();
          if (next.done) return;
          hash.update(next.value);
          yield next.value;
        }
      },
    };
    const verdict = await this.scanner(forScanner);
    for (let next = await plaintext.next(); !next.done; next = await plaintext.next())
      hash.update(next.value);
    await this.db
      .update(fileVersions)
      .set({
        scanStatus: verdict.status,
        scanDetail:
          verdict.status === 'infected'
            ? verdict.signature
            : verdict.status === 'unscanned'
              ? verdict.reason
              : null,
        sha256: hash.digest(),
      })
      .where(eq(fileVersions.id, versionId));
    if (verdict.status === 'infected')
      this.logger.warn({ versionId, signature: verdict.signature }, 'infected upload blocked');
  }

  /** Re-queues versions still pending after a while (crashed replica, scanner outage). */
  async sweep(olderThanMs = 2 * 60 * 1000): Promise<number> {
    const stale = await this.db
      .select({ id: fileVersions.id })
      .from(fileVersions)
      .where(
        and(
          eq(fileVersions.scanStatus, 'pending'),
          lt(fileVersions.createdAt, new Date(Date.now() - olderThanMs)),
        ),
      )
      .orderBy(asc(fileVersions.createdAt))
      .limit(100);
    for (const { id } of stale) this.enqueue(id);
    return stale.length;
  }
}
