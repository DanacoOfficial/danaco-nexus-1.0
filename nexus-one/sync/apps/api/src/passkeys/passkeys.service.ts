import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError, randomToken, UnauthorizedError } from '@nexus/service-kit';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { and, eq } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import { AuditService } from '../audit/audit.service.js';
import { Clock } from '../common/clock.js';
import type { RequestMeta } from '../common/request-meta.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { accounts, webauthnCredentials } from '../database/schema.js';
import { VALKEY } from '../tokens/tokens.service.js';

const CHALLENGE_TTL_SECONDS = 300;

export interface PasskeySummary {
  id: string;
  name: string;
  transports: string[];
  backupEligible: boolean;
  backupState: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

/** Passkeys (WebAuthn Level 3): discoverable credentials, usable for sign-in and as a second factor. */
@Injectable()
export class PasskeysService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(VALKEY) private readonly valkey: Redis,
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  private get origins(): string[] {
    return this.config.WEBAUTHN_ORIGINS.length > 0
      ? this.config.WEBAUTHN_ORIGINS
      : [this.config.PORTAL_ORIGIN];
  }

  private async storeChallenge(
    kind: string,
    challenge: string,
    accountId: string | null,
  ): Promise<string> {
    const handle = randomToken(24);
    await this.valkey.set(
      `webauthn:${kind}:${handle}`,
      JSON.stringify({ challenge, accountId }),
      'EX',
      CHALLENGE_TTL_SECONDS,
    );
    return handle;
  }

  private async takeChallenge(
    kind: string,
    handle: string,
  ): Promise<{ challenge: string; accountId: string | null }> {
    const raw = await this.valkey.getdel(`webauthn:${kind}:${handle}`);
    if (!raw) throw new UnauthorizedError('webauthn_challenge_expired', 'Start again');
    return JSON.parse(raw) as { challenge: string; accountId: string | null };
  }

  async count(accountId: string): Promise<number> {
    return (
      await this.db
        .select({ id: webauthnCredentials.id })
        .from(webauthnCredentials)
        .where(eq(webauthnCredentials.accountId, accountId))
    ).length;
  }

  async list(accountId: string): Promise<PasskeySummary[]> {
    const rows = await this.db
      .select()
      .from(webauthnCredentials)
      .where(eq(webauthnCredentials.accountId, accountId));
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      transports: row.transports,
      backupEligible: row.backupEligible,
      backupState: row.backupState,
      createdAt: row.createdAt.toISOString(),
      lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    }));
  }

  async registrationOptions(accountId: string) {
    const [account] = await this.db.select().from(accounts).where(eq(accounts.id, accountId));
    const existing = await this.db
      .select({ id: webauthnCredentials.id, transports: webauthnCredentials.transports })
      .from(webauthnCredentials)
      .where(eq(webauthnCredentials.accountId, accountId));
    const options = await generateRegistrationOptions({
      rpName: this.config.WEBAUTHN_RP_NAME,
      rpID: this.config.WEBAUTHN_RP_ID,
      userName: account!.email,
      userDisplayName: account!.displayName,
      userID: new TextEncoder().encode(accountId),
      attestationType: 'none',
      excludeCredentials: existing.map((c) => ({
        id: c.id,
        transports: c.transports as AuthenticatorTransport[],
      })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
    });
    const handle = await this.storeChallenge('register', options.challenge, accountId);
    return { handle, options };
  }

  async register(
    accountId: string,
    handle: string,
    response: RegistrationResponseJSON,
    name: string,
    meta: RequestMeta,
  ): Promise<PasskeySummary> {
    const stored = await this.takeChallenge('register', handle);
    if (stored.accountId !== accountId) throw new UnauthorizedError('webauthn_challenge_mismatch');
    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: stored.challenge,
        expectedOrigin: this.origins,
        expectedRPID: this.config.WEBAUTHN_RP_ID,
        requireUserVerification: false,
      });
    } catch (error) {
      throw new UnauthorizedError('webauthn_verification_failed', (error as Error).message);
    }
    if (!verification.verified) throw new UnauthorizedError('webauthn_verification_failed');
    const { credential, credentialBackedUp, credentialDeviceType } = verification.registrationInfo;
    await this.db.insert(webauthnCredentials).values({
      id: credential.id,
      accountId,
      publicKey: Buffer.from(credential.publicKey),
      signCount: credential.counter,
      transports: credential.transports ?? [],
      backupEligible: credentialDeviceType === 'multiDevice',
      backupState: credentialBackedUp,
      name,
    });
    await this.audit.record('passkey_added', accountId, meta, { credentialId: credential.id });
    return (await this.list(accountId)).find((p) => p.id === credential.id)!;
  }

  /** Options for signing in: for a known account (second factor) or usernameless (discoverable). */
  async authenticationOptions(accountId: string | null) {
    const allow = accountId
      ? (
          await this.db
            .select({ id: webauthnCredentials.id, transports: webauthnCredentials.transports })
            .from(webauthnCredentials)
            .where(eq(webauthnCredentials.accountId, accountId))
        ).map((c) => ({ id: c.id, transports: c.transports as AuthenticatorTransport[] }))
      : undefined;
    const options = await generateAuthenticationOptions({
      rpID: this.config.WEBAUTHN_RP_ID,
      userVerification: 'preferred',
      ...(allow ? { allowCredentials: allow } : {}),
    });
    const handle = await this.storeChallenge('authenticate', options.challenge, accountId);
    return { handle, options };
  }

  /** Verifies an assertion; returns the account and whether the user was verified (PIN/biometric). */
  async authenticate(
    handle: string,
    response: AuthenticationResponseJSON,
  ): Promise<{ accountId: string; userVerified: boolean }> {
    const stored = await this.takeChallenge('authenticate', handle);
    const [credential] = await this.db
      .select()
      .from(webauthnCredentials)
      .where(eq(webauthnCredentials.id, response.id));
    if (!credential || (stored.accountId && credential.accountId !== stored.accountId))
      throw new UnauthorizedError('webauthn_unknown_credential', 'Unknown passkey');
    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: stored.challenge,
        expectedOrigin: this.origins,
        expectedRPID: this.config.WEBAUTHN_RP_ID,
        credential: {
          id: credential.id,
          publicKey: new Uint8Array(credential.publicKey),
          counter: credential.signCount,
          transports: credential.transports as AuthenticatorTransport[],
        },
        requireUserVerification: false,
      });
    } catch (error) {
      throw new UnauthorizedError('webauthn_verification_failed', (error as Error).message);
    }
    if (!verification.verified) throw new UnauthorizedError('webauthn_verification_failed');
    await this.db
      .update(webauthnCredentials)
      .set({
        signCount: verification.authenticationInfo.newCounter,
        backupState: verification.authenticationInfo.credentialBackedUp,
        lastUsedAt: this.clock.now(),
      })
      .where(eq(webauthnCredentials.id, credential.id));
    return {
      accountId: credential.accountId,
      userVerified: verification.authenticationInfo.userVerified,
    };
  }

  async rename(accountId: string, id: string, name: string): Promise<void> {
    const updated = await this.db
      .update(webauthnCredentials)
      .set({ name })
      .where(and(eq(webauthnCredentials.id, id), eq(webauthnCredentials.accountId, accountId)))
      .returning({ id: webauthnCredentials.id });
    if (updated.length === 0) throw new NotFoundError('Passkey');
  }

  async remove(accountId: string, id: string, meta: RequestMeta): Promise<void> {
    const deleted = await this.db
      .delete(webauthnCredentials)
      .where(and(eq(webauthnCredentials.id, id), eq(webauthnCredentials.accountId, accountId)))
      .returning({ id: webauthnCredentials.id });
    if (deleted.length === 0) throw new NotFoundError('Passkey');
    await this.audit.record('passkey_removed', accountId, meta, { credentialId: id });
  }
}
