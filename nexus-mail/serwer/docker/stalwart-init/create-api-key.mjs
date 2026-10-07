// Creates the API key of the control plane on the server in recovery mode and writes its secret to the
// credentials volume, which the control plane mounts read-only as STALWART_API_KEY_FILE (mode 0644: only
// the initialiser and the control plane mount that volume, and they run as different users).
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
writeFileSync(target, secret, { mode: 0o644 });
process.stdout.write('stalwart-init: control plane API key written\n');
