#!/usr/bin/env node
// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-dns-zone/src/dev-server-cli.ts
// Responsibility:   Implements dev-server-cli.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync, watchFile } from 'node:fs';
import type { DnsRecord } from './records.js';
import { DevDnsServer } from './server.js';

/** Reads a records file: either a list of records or a list of zone entries (`{record, purpose}`). */
export function loadRecords(path: string): DnsRecord[] {
  const content = JSON.parse(readFileSync(path, 'utf8')) as unknown[];
  return content.map((entry) =>
    typeof entry === 'object' && entry !== null && 'record' in entry
      ? (entry as { record: DnsRecord }).record
      : (entry as DnsRecord),
  );
}

/* v8 ignore start */
if (import.meta.url === `file://${process.argv[1] ?? ''}`) {
  const [listen, recordsPath] = process.argv.slice(2);
  const match = /^(.+):(\d+)$/.exec(listen ?? '');
  if (!match?.[1] || !match[2] || recordsPath === undefined) {
    process.stderr.write('usage: nexus-dev-dns <host:port> <records.json>\n');
    process.exit(2);
  }
  const server = new DevDnsServer(loadRecords(recordsPath));
  // The file is rewritten when the stack adds keys or domains; reload keeps the server running.
  watchFile(recordsPath, { interval: 500 }, () => {
    try {
      server.setRecords(loadRecords(recordsPath));
    } catch (error) {
      process.stderr.write(
        `records reload failed: ${error instanceof Error ? error.message : String(error)}\n`,
      );
    }
  });
  await server.listen(match[1], Number(match[2]));
  process.stdout.write(`dev DNS listening on ${listen}\n`);
  const stop = (): void => {
    void server.close().then(() => process.exit(0));
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
/* v8 ignore stop */

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
