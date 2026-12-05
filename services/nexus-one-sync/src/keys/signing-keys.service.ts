// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/keys/signing-keys.service.ts
// Responsibility:   Implements signing-keys.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Keyring } from '@nexus/service-kit';
import { asc, gt, isNull, or, sql } from 'drizzle-orm';
import {
  exportJWK,
  exportPKCS8,
  generateKeyPair,
  importPKCS8,
  SignJWT,
  type JWK,
  type JWTPayload,
  type KeyObject,
} from 'jose';
import { Clock } from '../common/clock.js';
import { DATABASE, type Database } from '../database/db.js';
import { signingKeys } from '../database/schema.js';

export const KEYRING = Symbol('KEYRING');

const DAY = 24 * 60 * 60 * 1000;
/** A key signs for 30 days; its successor is published one day before it takes over. */
export const KEY_LIFETIME_MS = 30 * DAY;
export const KEY_PREPUBLISH_MS = DAY;
/** Retired keys stay in the JWKS long enough for every token they signed to expire. */
export const KEY_GRACE_MS = DAY;
const LOCK_ID = 7_301_042;

interface ActiveKey {
  kid: string;
  privateKey: KeyObject;
  activatesAt: Date;
}

/**
 * Ed25519 signing keys with scheduled rotation (ADR-0015). Private keys are stored encrypted
 * with the key-encryption key; every instance reads the same table, so rotation needs no restart.
 */
@Injectable()
export class SigningKeysService implements OnModuleInit, OnModuleDestroy {
  private published: JWK[] = [];
  private timer: ReturnType<typeof setInterval> | undefined;
  private active: ActiveKey | undefined;
  private loadedAt = 0;

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(KEYRING) private readonly keyring: Keyring,
    private readonly clock: Clock,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rotateIfDue();
    // Hourly check; rotation itself happens once per KEY_LIFETIME_MS.
    this.timer = setInterval(() => void this.rotateIfDue().catch(() => undefined), 60 * 60 * 1000);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  /** Creates the first key or the successor of a key close to the end of its lifetime. */
  async rotateIfDue(): Promise<void> {
    const now = this.clock.now();
    await this.db.transaction(async (tx) => {
      // Serialises rotation across instances started at the same time.
      await tx.execute(sql`select pg_advisory_xact_lock(${LOCK_ID})`);
      const latest = await tx
        .select()
        .from(signingKeys)
        .orderBy(sql`${signingKeys.activatesAt} desc`)
        .limit(1);
      const newest = latest[0];
      if (
        newest &&
        newest.activatesAt.getTime() + KEY_LIFETIME_MS - KEY_PREPUBLISH_MS > now.getTime()
      )
        return;
      const activatesAt = newest
        ? new Date(
            Math.max(
              now.getTime(),
              newest.activatesAt.getTime() + KEY_LIFETIME_MS - KEY_PREPUBLISH_MS,
            ) + KEY_PREPUBLISH_MS,
          )
        : now;
      const kid = `${activatesAt.toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 8)}`;
      const { publicKey, privateKey } = await generateKeyPair('EdDSA', {
        crv: 'Ed25519',
        extractable: true,
      });
      const pem = await exportPKCS8(privateKey);
      const jwk = { ...(await exportJWK(publicKey)), kid, alg: 'EdDSA', use: 'sig' };
      if (newest) {
        await tx
          .update(signingKeys)
          .set({ retiresAt: new Date(activatesAt.getTime() + KEY_GRACE_MS) })
          .where(sql`${signingKeys.kid} = ${newest.kid}`);
      }
      await tx.insert(signingKeys).values({
        kid,
        privateKey: this.keyring.encrypt(pem, `signing_keys:${kid}`),
        publicJwk: jwk,
        activatesAt,
      });
    });
    this.loadedAt = 0;
  }

  private async load(): Promise<void> {
    const now = this.clock.now();
    if (this.active && now.getTime() - this.loadedAt < 60_000) return;
    const rows = await this.db
      .select()
      .from(signingKeys)
      .where(or(isNull(signingKeys.retiresAt), gt(signingKeys.retiresAt, now)))
      .orderBy(asc(signingKeys.activatesAt));
    this.published = rows.map((row) => row.publicJwk as JWK);
    const current = rows.filter((row) => row.activatesAt <= now).at(-1);
    if (!current) throw new Error('No active signing key');
    if (this.active?.kid !== current.kid) {
      const pem = this.keyring.decryptString(current.privateKey, `signing_keys:${current.kid}`);
      this.active = {
        kid: current.kid,
        privateKey: (await importPKCS8(pem, 'EdDSA')) as KeyObject,
        activatesAt: current.activatesAt,
      };
    }
    this.loadedAt = now.getTime();
  }

  async jwks(): Promise<{ keys: JWK[] }> {
    await this.load();
    return { keys: this.published };
  }

  async sign(
    payload: JWTPayload,
    issuer: string,
    audience: string,
    ttlSeconds: number,
  ): Promise<string> {
    await this.load();
    const active = this.active!;
    const issuedAt = Math.floor(this.clock.now().getTime() / 1000);
    return new SignJWT(payload)
      .setProtectedHeader({ alg: 'EdDSA', kid: active.kid, typ: 'at+jwt' })
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt(issuedAt)
      .setExpirationTime(issuedAt + ttlSeconds)
      .setJti(crypto.randomUUID())
      .sign(active.privateKey);
  }

  /** Keys a verifier may trust right now (published and not retired). */
  async verificationKeys(): Promise<JWK[]> {
    await this.load();
    return this.published;
  }

  /** Test and operations hook: forces the next call to re-read the table. */
  invalidate(): void {
    this.loadedAt = 0;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
