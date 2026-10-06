import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

export interface TestUser {
  email: string;
  password: string;
  displayName: string;
}

interface MailpitSummary {
  ID: string;
}

const accounts = () => process.env['ACCOUNTS_URL'] ?? 'http://127.0.0.1:13001';
const mailpit = () => process.env['MAILPIT_URL'] ?? 'http://127.0.0.1:18025';

async function verificationToken(email: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const search = await fetch(`${mailpit()}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const { messages } = (await search.json()) as { messages: MailpitSummary[] };
    const first = messages[0];
    if (first) {
      const message = (await (await fetch(`${mailpit()}/api/v1/message/${first.ID}`)).json()) as {
        Text: string;
      };
      const token = /verify-email\?token=([A-Za-z0-9_-]+)/.exec(message.Text)?.[1];
      if (token) return token;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`no verification message for ${email} in Mailpit`);
}

/**
 * Creates an active Nexus Accounts user in the example.edu domain, whose mailbox Stalwart
 * authenticates through Nexus Accounts: sign-up through the public API, then the link from the
 * verification message caught by Mailpit.
 */
export async function createUser(
  options: { withMailbox: boolean } = { withMailbox: true },
): Promise<TestUser> {
  const user: TestUser = {
    email: `e2e-${randomBytes(5).toString('hex')}@${options.withMailbox ? 'example.edu' : 'example.org'}`,
    password: `Nx-${randomBytes(12).toString('base64url')}`,
    displayName: 'Ewa Testowa',
  };
  const registered = await fetch(`${accounts()}/v1/registrations`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...user, locale: 'pl-PL' }),
  });
  if (registered.status !== 202)
    throw new Error(`registration failed: ${registered.status} ${await registered.text()}`);
  const verified = await fetch(`${accounts()}/v1/registrations/verify`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: await verificationToken(user.email) }),
  });
  if (verified.status !== 200)
    throw new Error(`verification failed: ${verified.status} ${await verified.text()}`);
  if (!options.withMailbox) return user;
  // The mailbox exists before the first sign-in, as Account Center creates it (F6).
  execFileSync('node', [
    new URL('../../../nexus-mail-server/scripts/e2e-stalwart.mjs', import.meta.url).pathname,
    'provision',
    user.email,
  ]);
  return user;
}
