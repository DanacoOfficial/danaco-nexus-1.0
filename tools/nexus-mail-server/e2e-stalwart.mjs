#!/usr/bin/env node
// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/nexus-mail-server/e2e-stalwart.mjs
// Responsibility:   Implements e2e-stalwart.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// Stalwart switches for the end-to-end stack of the clients (tests/nexus-mail-client/e2e/stack.sh).
//
//   node tools/nexus-mail-server/e2e-stalwart.mjs default-directory on|off   mail tokens (OIDC) as the default directory
//   node tools/nexus-mail-server/e2e-stalwart.mjs provision <address>        create a mailbox on the server
//
// Bearer tokens are only verified against the default directory. While it is the OIDC directory the
// administrator's Basic password stops working (API keys are checked before the directory), so every
// call after the switch uses an API key created once and kept in .run/secrets/e2e-api-key; the
// development plan (`dev-stack.sh up`) can only be applied again after `default-directory off`.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { StalwartAdminClient } from '@nexus-mail/stalwart-client';

// Run directory of dev-stack.sh: .run/nexus-mail-server in the repository root unless DANACO_NEXUS_1_STACK_RUN says otherwise.
const run =
  process.env.DANACO_NEXUS_1_STACK_RUN ?? new URL('../../.run/nexus-mail-server', import.meta.url).pathname;
const ports = JSON.parse(
  readFileSync(new URL('./stalwart/environments/dev-ports.json', import.meta.url), 'utf8'),
);
const baseUrl = `http://127.0.0.1:${ports.stalwart.http}`;
const keyFile = join(run, 'secrets/e2e-api-key');

function basicAdmin() {
  return new StalwartAdminClient({
    baseUrl,
    auth: {
      type: 'basic',
      username: 'administrator@example.com',
      password: readFileSync(join(run, 'secrets/admin'), 'utf8').trim(),
    },
  });
}

async function keyAdmin(fresh = false) {
  // Re-applying the plan may remove keys it does not know, so switching on always starts from a new
  // key (the Basic password still works at that point).
  if (fresh || !existsSync(keyFile)) {
    const created = await basicAdmin().create('x:ApiKey', {
      description: 'Nexus Mail end-to-end stack',
      permissions: { '@type': 'Inherit' },
      allowedIps: {},
    });
    if (typeof created.secret !== 'string') throw new Error('Stalwart returned no API key secret');
    writeFileSync(keyFile, created.secret, { mode: 0o600 });
  }
  return new StalwartAdminClient({
    baseUrl,
    auth: { type: 'bearer', token: readFileSync(keyFile, 'utf8').trim() },
  });
}

async function defaultDirectory(state) {
  const admin = await keyAdmin(state === 'on');
  let directoryId = null;
  if (state === 'on') {
    const directories = await admin.query('x:Directory', {}, ['@type', 'issuerUrl']);
    const oidc = directories.find((directory) => directory['@type'] === 'Oidc');
    if (!oidc) throw new Error('the plan has no OIDC directory (dev-environment.mjs oidc)');
    directoryId = oidc.id;
  }
  await admin.update('x:Authentication', 'singleton', { directoryId });
  await admin.reloadSettings();
}

async function provision(address) {
  const [name, domain] = address.split('@');
  if (!name || !domain) throw new Error(`not an address: ${address}`);
  const admin = await keyAdmin();
  if (await admin.findAccount(name, domain)) return;
  await admin.createUser({ name, domain });
}

const [command, argument] = process.argv.slice(2);
if (command === 'default-directory' && (argument === 'on' || argument === 'off'))
  await defaultDirectory(argument);
else if (command === 'provision' && argument) await provision(argument);
else {
  process.stderr.write('usage: e2e-stalwart.mjs default-directory on|off | provision <address>\n');
  process.exit(2);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
