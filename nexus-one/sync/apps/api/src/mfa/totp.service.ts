import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictError,
  Keyring,
  NotFoundError,
  sha256,
  UnauthorizedError,
} from '@nexus/service-kit';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import { randomBytes } from 'node:crypto';
import { Secret, TOTP } from 'otpauth';
import { toDataURL } from 'qrcode';
import { AuditService } from '../audit/audit.service.js';
import { Clock } from '../common/clock.js';
import { uuidv7 } from '../common/ids.js';
import type { RequestMeta } from '../common/request-meta.js';
import { DATABASE, type Database } from '../database/db.js';
import { accounts, backupCodes, totpCredentials } from '../database/schema.js';
import { KEYRING } from '../keys/signing-keys.service.js';
import { VALKEY } from '../tokens/tokens.service.js';

export const BACKUP_CODE_COUNT = 10;
const BASE32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** 12 characters from a 32-symbol alphabet: 60 bits, formatted XXXX-XXXX-XXXX. */
export function generateBackupCode(): string {
  const bytes = randomBytes(12);
  const chars = [...bytes].map((b) => BASE32[b % 32]).join('');
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export function normalizeBackupCode(code: string): string {
  const compact = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `${compact.slice(0, 4)}-${compact.slice(4, 8)}-${compact.slice(8, 12)}`;
}

/** TOTP (RFC 6238: SHA-1, 6 digits, 30 s, ±1 step) with replay protection and backup codes. */
@Injectable()
export class TotpService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(KEYRING) private readonly keyring: Keyring,
    @Inject(VALKEY) private readonly valkey: Redis,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  private totp(secret: Secret, label: string): TOTP {
    return new TOTP({
      issuer: 'Nexus One',
      label,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret,
    });
  }

  async isEnabled(accountId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ confirmedAt: totpCredentials.confirmedAt })
      .from(totpCredentials)
      .where(eq(totpCredentials.accountId, accountId));
    return Boolean(row?.confirmedAt);
  }

  /** Starts enrolment; the secret stays unconfirmed until the first valid code. */
  async setup(
    accountId: string,
  ): Promise<{ otpauthUri: string; qrCodeDataUrl: string; secret: string }> {
    if (await this.isEnabled(accountId)) throw new ConflictError('totp_already_enabled');
    const [account] = await this.db
      .select({ email: accounts.email })
      .from(accounts)
      .where(eq(accounts.id, accountId));
    const secret = new Secret({ size: 20 });
    const encrypted = this.keyring.encrypt(secret.base32, `totp_credentials:${accountId}`);
    await this.db
      .insert(totpCredentials)
      .values({ accountId, secret: encrypted })
      .onConflictDoUpdate({
        target: totpCredentials.accountId,
        set: { secret: encrypted, confirmedAt: null, createdAt: this.clock.now() },
      });
    const otpauthUri = this.totp(secret, account!.email).toString();
    return {
      otpauthUri,
      qrCodeDataUrl: await toDataURL(otpauthUri, { errorCorrectionLevel: 'M', margin: 1 }),
      secret: secret.base32,
    };
  }

  async confirm(accountId: string, code: string, meta: RequestMeta): Promise<string[]> {
    const [row] = await this.db
      .select()
      .from(totpCredentials)
      .where(eq(totpCredentials.accountId, accountId));
    if (!row) throw new NotFoundError('TOTP enrolment');
    if (row.confirmedAt) throw new ConflictError('totp_already_enabled');
    if (!(await this.check(accountId, row.secret, code)))
      throw new UnauthorizedError('invalid_totp', 'The code is not valid');
    await this.db
      .update(totpCredentials)
      .set({ confirmedAt: this.clock.now() })
      .where(eq(totpCredentials.accountId, accountId));
    await this.audit.record('totp_enabled', accountId, meta);
    return this.regenerateBackupCodes(accountId, meta, false);
  }

  async disable(accountId: string, meta: RequestMeta): Promise<void> {
    await this.db.delete(totpCredentials).where(eq(totpCredentials.accountId, accountId));
    await this.db.delete(backupCodes).where(eq(backupCodes.accountId, accountId));
    await this.audit.record('totp_disabled', accountId, meta);
  }

  async verify(accountId: string, code: string): Promise<boolean> {
    const [row] = await this.db
      .select()
      .from(totpCredentials)
      .where(and(eq(totpCredentials.accountId, accountId), isNotNull(totpCredentials.confirmedAt)));
    return row ? this.check(accountId, row.secret, code) : false;
  }

  private async check(accountId: string, encryptedSecret: Buffer, code: string): Promise<boolean> {
    if (!/^\d{6}$/.test(code)) return false;
    const secret = Secret.fromBase32(
      this.keyring.decryptString(encryptedSecret, `totp_credentials:${accountId}`),
    );
    const timestamp = this.clock.now().getTime();
    const delta = this.totp(secret, 'x').validate({ token: code, timestamp, window: 1 });
    if (delta === null) return false;
    // A code is accepted once per time step, even within its validity window (replay).
    const counter = Math.floor(timestamp / 30_000) + delta;
    const fresh = await this.valkey.set(`totp_used:${accountId}:${counter}`, '1', 'EX', 120, 'NX');
    return fresh === 'OK';
  }

  async regenerateBackupCodes(
    accountId: string,
    meta: RequestMeta,
    audit = true,
  ): Promise<string[]> {
    const codes = Array.from({ length: BACKUP_CODE_COUNT }, generateBackupCode);
    await this.db.transaction(async (tx) => {
      await tx.delete(backupCodes).where(eq(backupCodes.accountId, accountId));
      await tx
        .insert(backupCodes)
        .values(codes.map((code) => ({ id: uuidv7(), accountId, codeHash: sha256(code) })));
    });
    if (audit) await this.audit.record('backup_codes_regenerated', accountId, meta);
    return codes;
  }

  async useBackupCode(accountId: string, code: string, meta: RequestMeta): Promise<boolean> {
    const [used] = await this.db
      .update(backupCodes)
      .set({ usedAt: this.clock.now() })
      .where(
        and(
          eq(backupCodes.accountId, accountId),
          eq(backupCodes.codeHash, sha256(normalizeBackupCode(code))),
          isNull(backupCodes.usedAt),
        ),
      )
      .returning({ id: backupCodes.id });
    if (used) await this.audit.record('backup_code_used', accountId, meta);
    return Boolean(used);
  }

  async remainingBackupCodes(accountId: string): Promise<number> {
    const rows = await this.db
      .select({ id: backupCodes.id })
      .from(backupCodes)
      .where(and(eq(backupCodes.accountId, accountId), isNull(backupCodes.usedAt)));
    return rows.length;
  }
}
