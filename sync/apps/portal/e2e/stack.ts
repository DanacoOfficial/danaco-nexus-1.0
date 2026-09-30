/**
 * Local stack for portal end-to-end tests: PostgreSQL and Valkey (Testcontainers), a capturing
 * SMTP server with an HTTP endpoint for received links, the built Account API and the portal
 * dev server proxying /v1 to it. Started by Playwright's webServer; stops everything on SIGTERM.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { startTestInfrastructure } from '../../../packages/service-kit/src/testing/index.ts';
import { Mailbox } from '../../api/test/support/mailbox.ts';

export const PORTAL_PORT = 5173;
// Uncommon ports: the CI host and developer machines already run services on the usual ones.
export const API_PORT = 46080;
export const MAIL_HTTP_PORT = 46025;
const ORIGIN = `http://localhost:${PORTAL_PORT}`;
const apiDir = fileURLToPath(new URL('../../api/', import.meta.url));
const portalDir = fileURLToPath(new URL('../', import.meta.url));

const infra = await startTestInfrastructure();
const mailbox = new Mailbox();
await mailbox.start();

const env = {
  ...process.env,
  NODE_ENV: 'test',
  HOST: '127.0.0.1',
  PORT: String(API_PORT),
  NEXUS_REGION: 'eu-central-1',
  LOG_LEVEL: 'warn',
  DATABASE_URL: infra.postgresUrl,
  VALKEY_URL: infra.valkeyUrl,
  PUBLIC_ORIGIN: ORIGIN,
  PORTAL_ORIGIN: ORIGIN,
  CORS_ORIGINS: ORIGIN,
  NEXUS_KEK: `e2e:${Buffer.alloc(32, 3).toString('base64')}`,
  CSRF_SECRET: Buffer.alloc(32, 5).toString('base64'),
  SMTP_URL: `smtp://127.0.0.1:${mailbox.port}`,
  MAIL_FROM: 'Nexus Account <no-reply@nexus.test>',
  WEBAUTHN_RP_ID: 'localhost',
  CLOUD_INTERNAL_URL: 'http://127.0.0.1:9/',
};

const children: ChildProcess[] = [];
function run(
  command: string,
  args: string[],
  cwd: string,
  extra: Record<string, string> = {},
): ChildProcess {
  const child = spawn(command, args, { cwd, env: { ...env, ...extra }, stdio: 'inherit' });
  children.push(child);
  return child;
}

await new Promise<void>((resolve, reject) =>
  run(process.execPath, ['dist/database/migrate-main.js'], apiDir).on('exit', (code) =>
    code === 0 ? resolve() : reject(new Error(`migrations exited with ${code}`)),
  ),
);
run(process.execPath, ['dist/main.js'], apiDir);

// Tests read the links the API mailed: GET /mail?to=<address> returns the last message.
createServer((request, response) => {
  const to = new URL(request.url ?? '/', 'http://mail').searchParams.get('to') ?? '';
  // The message is read before any header is written: when it has not arrived yet the lookup
  // throws, and answering 404 after a 200 was started crashed the whole stack.
  let body: string;
  try {
    body = JSON.stringify(mailbox.last(to));
  } catch {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': 'application/json' }).end(body);
}).listen(MAIL_HTTP_PORT, '127.0.0.1');

run(
  'pnpm',
  ['exec', 'vite', '--port', String(PORTAL_PORT), '--strictPort', '--host', '127.0.0.1'],
  portalDir,
  {
    NEXUS_ACCOUNT_API: `http://127.0.0.1:${API_PORT}`,
  },
);

async function shutdown() {
  for (const child of children) child.kill('SIGTERM');
  await mailbox.stop();
  await infra.stop();
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
