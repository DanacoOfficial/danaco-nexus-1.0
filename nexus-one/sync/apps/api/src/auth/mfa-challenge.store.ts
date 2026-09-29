import { Inject, Injectable } from '@nestjs/common';
import { randomToken, UnauthorizedError } from '@nexus/service-kit';
import type { Redis } from 'ioredis';
import { VALKEY } from '../tokens/tokens.service.js';

export interface MfaChallenge {
  accountId: string;
  clientId: string;
  amr: string[];
  attempts: number;
  /** OAuth authorization request waiting for this login, if any. */
  authorizeRequest?: string;
}

const TTL_SECONDS = 300;
export const MAX_MFA_ATTEMPTS = 5;

/** Pending second-factor challenges between password check and MFA verification. */
@Injectable()
export class MfaChallengeStore {
  constructor(@Inject(VALKEY) private readonly valkey: Redis) {}

  async create(challenge: Omit<MfaChallenge, 'attempts'>): Promise<string> {
    const id = randomToken(24);
    await this.valkey.set(
      `mfa:${id}`,
      JSON.stringify({ ...challenge, attempts: 0 }),
      'EX',
      TTL_SECONDS,
    );
    return id;
  }

  async get(id: string): Promise<MfaChallenge> {
    const raw = await this.valkey.get(`mfa:${id}`);
    if (!raw) throw new UnauthorizedError('mfa_challenge_expired', 'Sign in again');
    return JSON.parse(raw) as MfaChallenge;
  }

  /** Counts a failed attempt; the challenge is destroyed after MAX_MFA_ATTEMPTS. */
  async fail(id: string, challenge: MfaChallenge): Promise<void> {
    const attempts = challenge.attempts + 1;
    if (attempts >= MAX_MFA_ATTEMPTS) {
      await this.valkey.del(`mfa:${id}`);
      return;
    }
    await this.valkey.set(`mfa:${id}`, JSON.stringify({ ...challenge, attempts }), 'KEEPTTL');
  }

  async consume(id: string): Promise<void> {
    await this.valkey.del(`mfa:${id}`);
  }
}
