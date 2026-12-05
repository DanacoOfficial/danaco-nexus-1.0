#!/usr/bin/env node
// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-dns-zone/src/cli.ts
// Responsibility:   Implements cli.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { formatZoneFile, generateMailZone, MailZoneInputSchema } from './records.js';
import { serverQuery, verifyZone } from './verify.js';

/**
 * `nexus-dns-zone generate <input.json> [--json]` prints the zone for a Nexus Mail domain.
 * `nexus-dns-zone verify <input.json> <server-ip:port>` checks the published records and exits 1 when a
 * required record is missing or wrong.
 */
export async function run(argv: readonly string[], write: (text: string) => void): Promise<number> {
  const [command, inputPath, extra] = argv;
  if ((command !== 'generate' && command !== 'verify') || inputPath === undefined) {
    write('usage: nexus-dns-zone generate <input.json> [--json] | verify <input.json> <server-ip:port>\n');
    return 2;
  }
  const input = MailZoneInputSchema.parse(JSON.parse(readFileSync(inputPath, 'utf8')) as unknown);
  const records = generateMailZone(input);
  if (command === 'generate') {
    write(
      extra === '--json' ? `${JSON.stringify(records, null, 2)}\n` : formatZoneFile(input.domain, records),
    );
    return 0;
  }
  const match = /^(.+):(\d+)$/.exec(extra ?? '');
  if (!match?.[1] || !match[2]) {
    write('verify requires <server-ip:port>\n');
    return 2;
  }
  const result = await verifyZone(records, serverQuery({ host: match[1], port: Number(match[2]) }));
  for (const check of result.checks) {
    write(
      `${check.status.padEnd(8)} ${check.expected.required ? 'required ' : 'optional '} ${check.expected.record.type.padEnd(5)} ${check.expected.record.name} ${check.detail}\n`,
    );
  }
  write(result.ready ? 'READY\n' : 'NOT READY\n');
  return result.ready ? 0 : 1;
}

/* v8 ignore start */
if (import.meta.url === `file://${process.argv[1] ?? ''}`) {
  run(process.argv.slice(2), (text) => process.stdout.write(text)).then(
    (code) => (process.exitCode = code),
    (error: unknown) => {
      process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    },
  );
}
/* v8 ignore stop */

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
