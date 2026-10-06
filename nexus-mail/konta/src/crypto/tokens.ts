import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** Opaque token for e-mail links (verification, password reset): 256 bits, URL safe. */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Only hashes of link tokens are stored, so a database leak does not expose usable links. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('base64url');
}

export function constantTimeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, 'utf8');
  const b = Buffer.from(right, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
