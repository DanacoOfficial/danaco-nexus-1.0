// Creates the API key of the control plane on the server in recovery mode and writes its secret to the
// credentials volume (mode 0640), which the control plane mounts read-only as STALWART_API_KEY_FILE.
// A fresh key every run: applying the plan may remove keys the plan does not know.
import { writeFileSync } from 'node:fs';
import { StalwartAdminClient } from '/opt/stalwart-client/dist/index.js';

const [baseUrl, username, password, target] = process.argv.slice(2);
if (!baseUrl || !username || !password || !target) {
  process.stderr.write('usage: create-api-key.mjs <url> <user> <password> <file>\n');
  process.exit(2);
}
const admin = new StalwartAdminClient({ baseUrl, auth: { type: 'basic', username, password } });
const created = await admin.create('x:ApiKey', {
  description: 'Nexus Mail control plane',
  permissions: { '@type': 'Inherit' },
  allowedIps: {},
});
if (typeof created.secret !== 'string') throw new Error('Stalwart returned no API key secret');
writeFileSync(target, created.secret, { mode: 0o640 });
process.stdout.write('stalwart-init: control plane API key written\n');
