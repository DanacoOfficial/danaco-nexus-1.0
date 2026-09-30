import { hash, verify } from '@node-rs/argon2';

/**
 * Argon2id parameters from the OWASP Password Storage Cheat Sheet (m=19 MiB, t=2, p=1) raised to
 * m=64 MiB, t=3, which keeps a verification under ~100 ms on the production host.
 */
export const ARGON2_OPTIONS = { algorithm: 2, memoryCost: 65_536, timeCost: 3, parallelism: 1 } as const;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

/**
 * A precomputed hash verified when the account does not exist, so the response time of a failed login
 * does not reveal whether the e-mail address is registered.
 */
let dummyHash: Promise<string> | undefined;
export async function verifyAgainstDummy(password: string): Promise<void> {
  dummyHash ??= hashPassword('nexus-accounts-timing-equalizer');
  await verifyPassword(await dummyHash, password);
}

export type PasswordProblem = 'too_short' | 'too_long' | 'contains_email' | 'too_common' | 'low_variety';

const COMMON_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  'qwerty',
  'qwerty123',
  'qwertyuiop',
  '123456',
  '12345678',
  '123456789',
  '1234567890',
  '111111',
  '000000',
  'iloveyou',
  'admin',
  'administrator',
  'welcome',
  'letmein',
  'monkey',
  'dragon',
  'football',
  'abc123',
  'haslo',
  'haslo123',
  'zaq12wsx',
  '1qaz2wsx',
  'polska',
  'kochamcie',
  'nexus',
  'nexusmail',
]);

/**
 * Password policy following NIST SP 800-63B: length is the main requirement, no composition rules, a
 * blocklist of common and context-specific values, and at least a minimal variety of characters.
 */
export function checkPassword(password: string, email: string, minLength: number): PasswordProblem[] {
  const problems: PasswordProblem[] = [];
  const length = Array.from(password).length;
  if (length < minLength) problems.push('too_short');
  if (length > 256) problems.push('too_long');
  const normalized = password.toLowerCase().replace(/[^a-z0-9]/g, '');
  const localPart = email.toLowerCase().replace(/@.*$/, '');
  if (localPart.length >= 3 && password.toLowerCase().includes(localPart)) problems.push('contains_email');
  if (COMMON_PASSWORDS.has(password.toLowerCase()) || COMMON_PASSWORDS.has(normalized.replace(/\d+$/, ''))) {
    problems.push('too_common');
  }
  if (new Set(password).size < 5) problems.push('low_variety');
  return problems;
}
