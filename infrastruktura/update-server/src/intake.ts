import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { IntakeSink } from './server.js';

/**
 * Stores crash reports and event logs as files (one per request) under `dir/crash` and
 * `dir/events`, with the content type in a sidecar; shipping them onwards (object storage,
 * crash symbolication) is done by the platform, not the request path.
 */
export function fileSink(dir: string, now: () => Date = () => new Date()): IntakeSink {
  async function store(kind: 'crash' | 'events', body: Buffer, contentType: string) {
    const day = now().toISOString().slice(0, 10);
    const target = join(dir, kind, day);
    await mkdir(target, { recursive: true });
    const name = randomUUID();
    await writeFile(join(target, `${name}.bin`), body);
    await writeFile(join(target, `${name}.type`), contentType);
  }
  return {
    crashReport: (body, type) => store('crash', body, type),
    eventLog: (body, type) => store('events', body, type),
  };
}
