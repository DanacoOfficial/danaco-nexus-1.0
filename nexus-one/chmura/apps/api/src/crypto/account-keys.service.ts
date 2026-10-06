import { Inject, Injectable } from '@nestjs/common';
import type { Keyring } from '@nexus/service-kit';
import { eq } from 'drizzle-orm';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { DATABASE, type Database } from '../database/db.js';
import { accountKeys } from '../database/schema.js';

export const KEYRING = Symbol('KEYRING');

/**
 * Per-account data-encryption keys (envelope encryption). The DEK encrypts the account's objects;
 * only its KEK-wrapped form is stored, so a database or bucket leak alone reveals nothing, and
 * deleting the wrapped key crypto-shreds every object of the account.
 */
@Injectable()
export class AccountKeysService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(KEYRING) private readonly keyring: Keyring,
  ) {}

  private aad(accountId: string): string {
    return `cloud_account_keys:${accountId}`;
  }

  async dataKey(accountId: string): Promise<Buffer> {
    const [existing] = await this.db
      .select()
      .from(accountKeys)
      .where(eq(accountKeys.accountId, accountId));
    if (existing) return this.keyring.decrypt(existing.wrappedDek, this.aad(accountId));
    const dek = randomBytes(32);
    await this.db
      .insert(accountKeys)
      .values({ accountId, wrappedDek: this.keyring.encrypt(dek, this.aad(accountId)) })
      .onConflictDoNothing();
    // A concurrent request may have created the key first; always use the stored one.
    const [stored] = await this.db
      .select()
      .from(accountKeys)
      .where(eq(accountKeys.accountId, accountId));
    return this.keyring.decrypt(stored!.wrappedDek, this.aad(accountId));
  }

  /** Small values kept in the database (upload tails) are sealed with the same key. */
  sealValue(key: Buffer, value: Buffer, context: string): Buffer {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from(context));
    return Buffer.concat([iv, cipher.update(value), cipher.final(), cipher.getAuthTag()]);
  }

  openValue(key: Buffer, sealed: Buffer, context: string): Buffer {
    // A fixed tag length: a truncated value must not verify with a shorter, weaker tag.
    const decipher = createDecipheriv('aes-256-gcm', key, sealed.subarray(0, 12), {
      authTagLength: 16,
    });
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(sealed.subarray(sealed.length - 16));
    return Buffer.concat([
      decipher.update(sealed.subarray(12, sealed.length - 16)),
      decipher.final(),
    ]);
  }

  async forget(accountId: string): Promise<void> {
    await this.db.delete(accountKeys).where(eq(accountKeys.accountId, accountId));
  }
}
