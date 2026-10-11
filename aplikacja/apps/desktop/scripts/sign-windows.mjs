// Authenticode signing of the Windows installer and executable, called by Tauri for each file (`signCommand`).
// The certificate and its password live in files outside the repository (mode 0600); without them the file
// stays unsigned and the build says so, so a build without a certificate still produces an installer.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const file = process.argv[2];
const certificate = process.env.NEXUS_MAIL_CODESIGN_PFX_FILE;
const passwordFile = process.env.NEXUS_MAIL_CODESIGN_PASSWORD_FILE;
const timestamp = process.env.NEXUS_MAIL_CODESIGN_TIMESTAMP_URL ?? 'http://timestamp.digicert.com';

if (!file) {
  console.error('Usage: sign-windows.mjs <file>');
  process.exit(2);
}

if (!certificate || !passwordFile || !existsSync(certificate) || !existsSync(passwordFile)) {
  console.warn(`Authenticode: no certificate configured, ${file} is left unsigned.`);
  process.exit(0);
}

const password = readFileSync(passwordFile, 'utf8').trim();
const signed = spawnSync(
  'signtool',
  ['sign', '/fd', 'sha256', '/f', certificate, '/p', password, '/tr', timestamp, '/td', 'sha256', file],
  { stdio: 'inherit' },
);
process.exit(signed.status ?? 1);
