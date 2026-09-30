import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { exportJWK, generateKeyPair, type JWK } from 'jose';
import { type Kysely, sql } from 'kysely';
import { SECRET_BOX } from '../crypto/secret-box.provider.js';
import type { SecretBox } from '../crypto/secret-box.js';
import { DATABASE } from '../database/database.js';
import type { Database, SigningKey } from '../database/schema.js';

export const SIGNING_ALGORITHM = 'ES256';
/** A key signs tokens for 30 days. */
export const KEY_LIFETIME_MS = 30 * 86_400_000;
/**
 * A new key is published this long before it starts signing. Stalwart re-reads the JWKS for an unknown
 * `kid` only when its copy is older than 300 s, so the lead time must exceed that by a wide margin.
 */
export const PUBLICATION_LEAD_MS = 86_400_000;
/** A retired key stays published until every token it signed has expired. */
export const RETIREMENT_GRACE_MS = 86_400_000;

export interface KeySet {
  /** Private JWKs for the provider, the signing key first. */
  privateKeys: JWK[];
  version: string;
}

@Injectable()
export class SigningKeysService {
  constructor(
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    @Inject(SECRET_BOX) private readonly box: SecretBox,
  ) {}

  private async create(state: 'next' | 'current', now: Date): Promise<void> {
    const { privateKey, publicKey } = await generateKeyPair(SIGNING_ALGORITHM, { extractable: true });
    const kid = randomUUID();
    const privateJwk = { ...(await exportJWK(privateKey)), kid, alg: SIGNING_ALGORITHM, use: 'sig' };
    const publicJwk = { ...(await exportJWK(publicKey)), kid, alg: SIGNING_ALGORITHM, use: 'sig' };
    await this.db
      .insertInto('signing_keys')
      .values({
        kid,
        algorithm: SIGNING_ALGORITHM,
        private_jwk_encrypted: this.box.seal(JSON.stringify(privateJwk), `signing-key:${kid}`),
        public_jwk: JSON.stringify(publicJwk),
        state,
        // The lifecycle compares these times with `now`, so both come from the same clock.
        created_at: now,
        activated_at: state === 'current' ? now : null,
      })
      .execute();
  }

  /**
   * Advances the key lifecycle; safe to run on every instance at any interval because each step is a
   * conditional state change inside one transaction with a table lock.
   *   - no current key → create one (first start);
   *   - current key older than lifetime − lead and no next key → create the next key (published only);
   *   - current key older than lifetime and next key published long enough → promote next, retire current;
   *   - retired keys past the grace period → delete.
   */
  async rotate(now = new Date()): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      await sql`LOCK TABLE signing_keys IN EXCLUSIVE MODE`.execute(trx);
      const keys = await trx.selectFrom('signing_keys').selectAll().execute();
      const current = keys.find((key) => key.state === 'current');
      const next = keys.find((key) => key.state === 'next');
      const service = new SigningKeysService(trx, this.box);
      if (!current) {
        await service.create('current', now);
        return;
      }
      const age = now.getTime() - (current.activated_at ?? current.created_at).getTime();
      if (!next && age >= KEY_LIFETIME_MS - PUBLICATION_LEAD_MS) {
        await service.create('next', now);
      } else if (
        next &&
        age >= KEY_LIFETIME_MS &&
        now.getTime() - next.created_at.getTime() >= PUBLICATION_LEAD_MS
      ) {
        await trx
          .updateTable('signing_keys')
          .set({ state: 'retired', retired_at: now })
          .where('kid', '=', current.kid)
          .execute();
        await trx
          .updateTable('signing_keys')
          .set({ state: 'current', activated_at: now })
          .where('kid', '=', next.kid)
          .execute();
      }
      await trx
        .deleteFrom('signing_keys')
        .where('state', '=', 'retired')
        .where('retired_at', '<', new Date(now.getTime() - RETIREMENT_GRACE_MS))
        .execute();
    });
  }

  async keySet(): Promise<KeySet> {
    const keys = await this.db.selectFrom('signing_keys').selectAll().execute();
    const order: Record<SigningKey['state'], number> = { current: 0, next: 1, retired: 2 };
    keys.sort((left, right) => order[left.state] - order[right.state]);
    if (keys[0]?.state !== 'current') throw new Error('No current signing key; run rotation first');
    return {
      privateKeys: keys.map(
        (key) => JSON.parse(this.box.open(key.private_jwk_encrypted, `signing-key:${key.kid}`)) as JWK,
      ),
      version: keys.map((key) => `${key.kid}:${key.state}`).join(','),
    };
  }
}
