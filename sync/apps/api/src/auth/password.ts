import { hash, verify } from '@node-rs/argon2';
import { z } from 'zod';

/** OWASP Password Storage Cheat Sheet parameters for Argon2id (19 MiB, t=2, p=1). */
const ARGON2_OPTIONS = { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

// Verifying against a real hash for unknown accounts keeps response time independent of
// whether the e-mail exists (no account enumeration by timing).
let dummyHash: Promise<string> | undefined;

export const passwordSchema = z
  .string()
  .min(12, 'Password must have at least 12 characters')
  .max(256, 'Password must have at most 256 characters');

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string | null,
  password: string,
): Promise<boolean> {
  if (!passwordHash) {
    dummyHash ??= hashPassword('nexus-timing-equaliser');
    await verify(await dummyHash, password);
    return false;
  }
  return verify(passwordHash, password);
}

/** Rejects passwords built from the account's own e-mail or name (NIST SP 800-63B 3.1.1.2). */
export function passwordContextProblem(
  password: string,
  email: string,
  displayName: string,
): string | undefined {
  const lower = password.toLowerCase();
  const localPart = email.split('@')[0]?.toLowerCase() ?? '';
  if (localPart.length >= 4 && lower.includes(localPart))
    return 'Password must not contain your e-mail address';
  const nameParts = displayName
    .toLowerCase()
    .split(/\s+/)
    .filter((part) => part.length >= 4);
  if (nameParts.some((part) => lower.includes(part))) return 'Password must not contain your name';
  if (new Set(lower).size < 4) return 'Password is too repetitive';
  return undefined;
}
