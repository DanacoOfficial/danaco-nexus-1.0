import { Inject, Injectable } from '@nestjs/common';
import {
  type AuthenticationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type { Redis } from 'ioredis';
import type { Kysely } from 'kysely';
import { Errors } from '../common/errors.js';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { DATABASE } from '../database/database.js';
import type { Database, WebauthnCredential } from '../database/schema.js';
import { VALKEY } from '../rate-limit/rate-limit.service.js';

const CHALLENGE_TTL_SECONDS = 300;

export interface PasskeySummary {
  id: string;
  name: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: Date;
  lastUsedAt: Date | null;
}

/**
 * Passkeys (WebAuthn Level 3): registration and assertion ceremonies with challenges kept in Valkey for
 * five minutes and consumed on first use. Resident keys are required so a passkey can also start a
 * sign-in without an e-mail address (discoverable credentials).
 */
@Injectable()
export class WebauthnService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    @Inject(VALKEY) private readonly valkey: Redis,
  ) {}

  private async storeChallenge(key: string, challenge: string): Promise<void> {
    await this.valkey.set(`nexus-accounts:webauthn:${key}`, challenge, 'EX', CHALLENGE_TTL_SECONDS);
  }

  private async takeChallenge(key: string): Promise<string> {
    const challenge = await this.valkey.getdel(`nexus-accounts:webauthn:${key}`);
    if (challenge === null) throw Errors.invalidSecondFactor();
    return challenge;
  }

  async list(userId: string): Promise<PasskeySummary[]> {
    const rows = await this.db
      .selectFrom('webauthn_credentials')
      .selectAll()
      .where('user_id', '=', userId)
      .orderBy('created_at')
      .execute();
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      deviceType: row.device_type,
      backedUp: row.backed_up,
      createdAt: row.created_at,
      lastUsedAt: row.last_used_at,
    }));
  }

  async count(userId: string): Promise<number> {
    const row = await this.db
      .selectFrom('webauthn_credentials')
      .select((eb) => eb.fn.countAll<string>().as('count'))
      .where('user_id', '=', userId)
      .executeTakeFirstOrThrow();
    return Number(row.count);
  }

  async registrationOptions(user: {
    id: string;
    email: string;
    display_name: string;
  }): Promise<PublicKeyCredentialCreationOptionsJSON> {
    const existing = await this.db
      .selectFrom('webauthn_credentials')
      .select(['id', 'transports'])
      .where('user_id', '=', user.id)
      .execute();
    const options = await generateRegistrationOptions({
      rpName: this.config.WEBAUTHN_RP_NAME,
      rpID: this.config.WEBAUTHN_RP_ID,
      userName: user.email,
      userDisplayName: user.display_name,
      userID: new TextEncoder().encode(user.id),
      attestationType: 'none',
      excludeCredentials: existing.map((credential) => ({
        id: credential.id,
        transports: credential.transports,
      })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      supportedAlgorithmIDs: [-8, -7, -257],
    });
    await this.storeChallenge(`register:${user.id}`, options.challenge);
    return options;
  }

  async register(userId: string, response: RegistrationResponseJSON, name: string): Promise<PasskeySummary> {
    const expectedChallenge = await this.takeChallenge(`register:${userId}`);
    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: this.config.WEBAUTHN_ORIGINS,
      expectedRPID: this.config.WEBAUTHN_RP_ID,
      requireUserVerification: true,
    }).catch(() => ({ verified: false as const }));
    if (!verification.verified) throw Errors.invalidSecondFactor();
    const info = verification.registrationInfo;
    const row = await this.db
      .insertInto('webauthn_credentials')
      .values({
        id: info.credential.id,
        user_id: userId,
        public_key: Buffer.from(info.credential.publicKey).toString('base64url'),
        counter: info.credential.counter,
        transports: info.credential.transports ?? [],
        device_type: info.credentialDeviceType,
        backed_up: info.credentialBackedUp,
        aaguid: info.aaguid,
        name: name.trim().slice(0, 64) || 'Passkey',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return {
      id: row.id,
      name: row.name,
      deviceType: row.device_type,
      backedUp: row.backed_up,
      createdAt: row.created_at,
      lastUsedAt: null,
    };
  }

  /**
   * Options for an assertion. With a known user the allow list names its credentials; without one
   * (passkey-first sign-in) the list is empty and the authenticator offers discoverable credentials.
   */
  async authenticationOptions(
    ceremonyId: string,
    userId: string | null,
  ): Promise<PublicKeyCredentialRequestOptionsJSON> {
    const credentials = userId
      ? await this.db
          .selectFrom('webauthn_credentials')
          .select(['id', 'transports'])
          .where('user_id', '=', userId)
          .execute()
      : [];
    const options = await generateAuthenticationOptions({
      rpID: this.config.WEBAUTHN_RP_ID,
      allowCredentials: credentials.map((credential) => ({
        id: credential.id,
        transports: credential.transports,
      })),
      userVerification: 'required',
    });
    await this.storeChallenge(`authenticate:${ceremonyId}`, options.challenge);
    return options;
  }

  /** Verifies an assertion and returns the owner of the credential; the signature counter must not go back. */
  async authenticate(ceremonyId: string, response: AuthenticationResponseJSON): Promise<{ userId: string }> {
    const expectedChallenge = await this.takeChallenge(`authenticate:${ceremonyId}`);
    const stored: WebauthnCredential | undefined = await this.db
      .selectFrom('webauthn_credentials')
      .selectAll()
      .where('id', '=', response.id)
      .executeTakeFirst();
    if (!stored) throw Errors.invalidSecondFactor();
    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: this.config.WEBAUTHN_ORIGINS,
      expectedRPID: this.config.WEBAUTHN_RP_ID,
      requireUserVerification: true,
      credential: {
        id: stored.id,
        publicKey: new Uint8Array(Buffer.from(stored.public_key, 'base64url')),
        counter: Number(stored.counter),
        transports: stored.transports,
      },
    }).catch(() => ({ verified: false as const, authenticationInfo: undefined }));
    if (!verification.verified) throw Errors.invalidSecondFactor();
    await this.db
      .updateTable('webauthn_credentials')
      .set({
        counter: verification.authenticationInfo.newCounter,
        last_used_at: new Date(),
        backed_up: verification.authenticationInfo.credentialBackedUp,
      })
      .where('id', '=', stored.id)
      .execute();
    return { userId: stored.user_id };
  }

  async remove(userId: string, credentialId: string): Promise<void> {
    const result = await this.db
      .deleteFrom('webauthn_credentials')
      .where('user_id', '=', userId)
      .where('id', '=', credentialId)
      .executeTakeFirst();
    if (Number(result.numDeletedRows) === 0) throw Errors.notFound('The passkey');
  }

  async rename(userId: string, credentialId: string, name: string): Promise<void> {
    const result = await this.db
      .updateTable('webauthn_credentials')
      .set({ name: name.trim().slice(0, 64) || 'Passkey' })
      .where('user_id', '=', userId)
      .where('id', '=', credentialId)
      .executeTakeFirst();
    if (Number(result.numUpdatedRows) === 0) throw Errors.notFound('The passkey');
  }
}
