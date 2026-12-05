// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/nexus-mail-server/docker/stalwart-init/create-api-key.mjs
// Responsibility:   Implements create-api-key.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Creates the API key of the control plane on the server in recovery mode and writes its secret to the
// credentials volume, which the control plane mounts read-only as STALWART_API_KEY_FILE (mode 0644 by default:
// only the initialiser and the control plane mount that volume, and they run as different users; the host
// stages set API_KEY_FILE_MODE=640 and give the control plane read access through an ACL).
// init.sh calls it on the first run, before the mail-token directory becomes the default, and again only
// when the file is gone; later plans leave the accounts' credentials, so the key survives them.
// Recovery mode admits only the recovery administrator, which has no account of its own, so the key is
// created in the account of the plan's `administrator` (the `accountId` of the call).
import { writeFileSync } from 'node:fs';
import { StalwartAdminClient } from '/opt/stalwart-client/dist/index.js';

const [baseUrl, username, password, target] = process.argv.slice(2);
if (!baseUrl || !username || !password || !target) {
  process.stderr.write('usage: create-api-key.mjs <url> <recovery-user> <recovery-password> <file>\n');
  process.exit(2);
}
const admin = new StalwartAdminClient({ baseUrl, auth: { type: 'basic', username, password } });
const { ids } = await admin.invoke('x:Account/query', {});
const { list } = await admin.invoke('x:Account/get', { ids, properties: ['name'] });
const owner = (Array.isArray(list) ? list : []).find((account) => account?.name === 'administrator');
if (typeof owner?.id !== 'string') throw new Error('The plan has no administrator account');

const result = await admin.invoke('x:ApiKey/set', {
  accountId: owner.id,
  create: {
    new: { description: 'Nexus Mail control plane', permissions: { '@type': 'Inherit' }, allowedIps: {} },
  },
});
const secret = result.created?.new?.secret;
if (typeof secret !== 'string') {
  throw new Error(`Stalwart did not create the API key: ${JSON.stringify(result.notCreated ?? {})}`);
}
// API_KEY_FILE_MODE (octal, default 644 for a named volume read by another uid) lets a host stage write 0640
// and grant the reader through an ACL of the directory.
const mode = Number.parseInt(process.env.API_KEY_FILE_MODE ?? '644', 8);
if (!Number.isInteger(mode) || mode < 0 || mode > 0o777) {
  throw new Error('API_KEY_FILE_MODE must be an octal file mode');
}
writeFileSync(target, secret, { mode });
process.stdout.write('stalwart-init: control plane API key written\n');

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
