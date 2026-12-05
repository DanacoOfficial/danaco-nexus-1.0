// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/errors.ts
// Responsibility:   Implements errors.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapMethodError, JmapNetworkError, JmapRequestError, MailboxError } from '@nexus-mail/jmap-client';
import type { ClientMessageKey } from './messages.js';
import { CryptoError } from './crypto/types.js';
import { NoMailboxError } from './mail-token.js';
import { OidcError } from './oidc.js';

/** The person has to sign in again: no token, or the one held was refused after a renewal. */
export class SignedOutError extends Error {
  constructor() {
    super('signed out');
    this.name = 'SignedOutError';
  }
}

/** A feature that works only with the server was used while the app runs from its local replica. */
export class NeedsConnectionError extends Error {
  constructor() {
    super('needs a connection');
    this.name = 'NeedsConnectionError';
  }
}

/** The system key store refused to keep or return the tokens. */
export class KeychainError extends Error {
  constructor(detail: string) {
    super(`key store: ${detail}`);
    this.name = 'KeychainError';
  }
}

/** Failure of the assistant service, already classified by `runAssistant`. */
export class AssistantError extends Error {
  constructor(
    readonly reason:
      | 'interrupted'
      | 'unavailable'
      | 'rate-limited'
      | 'signed-out'
      | 'plan-required'
      | 'credits-exhausted'
      | 'busy'
      | 'too-large'
      | 'failed',
  ) {
    super(`assistant: ${reason}`);
    this.name = 'AssistantError';
  }
}

/**
 * The assistant is not given the content of an encrypted message, also after the person decrypted it on this
 * device: the message was protected so that only the people it is addressed to read it, and the assistant is a
 * service outside the device.
 */
export class EncryptedMessageError extends Error {
  constructor() {
    super('the assistant does not read encrypted messages');
    this.name = 'EncryptedMessageError';
  }
}

/** A refusal of the control plane for accounts at other providers; `type` is the problem slug, for example `external-account/auth`. */
export class ExternalApiError extends Error {
  constructor(
    readonly status: number,
    readonly type: string,
  ) {
    super(`The mail service answered ${String(status)}`);
    this.name = 'ExternalApiError';
  }

  /** The account needs a new sign-in at its provider. */
  get needsSignIn(): boolean {
    return this.type.endsWith('external-account/auth');
  }

  /** The installation does not offer the feature or the provider, or the limit of accounts is reached. */
  get unavailable(): boolean {
    return ['external-accounts-unavailable', 'provider-not-configured', 'external-account-limit'].some(
      (slug) => this.type.endsWith(slug),
    );
  }
}

/** Reasons the compose flow rejects a message before anything is sent. */
export class ComposeError extends Error {
  constructor(
    readonly reason: 'no-recipient' | 'invalid-recipients' | 'no-identity' | 'no-mailbox',
    readonly addresses: readonly string[] = [],
  ) {
    super(`compose: ${reason}`);
    this.name = 'ComposeError';
  }
}

export interface HumanError {
  /** Text for the person, without technical detail. */
  key: ClientMessageKey;
  params?: Record<string, string>;
  /** Trying again may help (network, server load); the screen then offers a retry action. */
  retry: boolean;
  /** The only way forward is the sign-in screen. */
  signIn: boolean;
}

const plain = (key: ClientMessageKey, retry = false): HumanError => ({ key, retry, signIn: false });

const METHOD_ERRORS: Record<string, HumanError> = {
  tooLarge: plain('errors.tooLarge'),
  notFound: plain('errors.notFound'),
  forbidden: plain('errors.forbidden'),
  rateLimit: plain('errors.rateLimited', true),
  serverUnavailable: plain('errors.server', true),
};

function describeCrypto(error: CryptoError): HumanError {
  switch (error.reason) {
    case 'locked':
      return plain(error.detail.includes('backup') ? 'errors.cryptoBackup' : 'errors.cryptoLocked');
    case 'wrong-passphrase':
      return plain(error.detail.includes('short') ? 'errors.cryptoPassphraseShort' : 'errors.cryptoPassphrase');
    case 'no-key':
      return plain('errors.cryptoNoKey');
    case 'no-recipient-key':
      return { ...plain('errors.cryptoNoRecipientKey'), params: { addresses: error.detail.join(', ') } };
    case 'not-for-me':
      return plain('errors.cryptoNotForMe');
    case 'invalid-key':
      return plain('errors.cryptoInvalidKey');
    case 'unsupported':
      return plain(error.detail.includes('p12-legacy') ? 'errors.cryptoP12Legacy' : 'errors.cryptoUnsupported');
    case 'directory':
      return plain('errors.cryptoDirectory', true);
    case 'damaged':
      return plain('errors.cryptoDamaged');
  }
}

/** Turns any failure of the clients into a message a person can act on; technical text never reaches the screen. */
export function describeError(error: unknown): HumanError {
  if (error instanceof SignedOutError) return { key: 'errors.signedOut', retry: false, signIn: true };
  if (error instanceof NoMailboxError) return plain('errors.noMailbox');
  if (error instanceof KeychainError) return plain('errors.keychain');
  if (error instanceof NeedsConnectionError) return plain('errors.needsConnection', true);
  if (error instanceof EncryptedMessageError) return plain('errors.assistantEncrypted');
  if (error instanceof CryptoError) return describeCrypto(error);
  if (error instanceof JmapNetworkError) return plain('errors.network', true);
  if (error instanceof MailboxError) {
    if (error.type === 'mailboxHasEmail' || error.type === 'mailboxHasChild')
      return plain('errors.folderNotEmpty');
    if (error.type === 'invalidProperties' || error.type === 'invalidArguments')
      return plain('errors.folderName');
    return plain('errors.folderRefused');
  }
  if (error instanceof JmapRequestError) {
    if (error.status === 401) return { key: 'errors.signedOut', retry: false, signIn: true };
    if (error.status === 403) return plain('errors.forbidden');
    if (error.status === 413) return plain('errors.tooLarge');
    if (error.status === 429) return plain('errors.rateLimited', true);
    if (error.status >= 500) return plain('errors.server', true);
    return plain('errors.generic', true);
  }
  if (error instanceof JmapMethodError) return METHOD_ERRORS[error.type] ?? plain('errors.generic', true);
  if (error instanceof OidcError) {
    return error.reason === 'discovery'
      ? plain('errors.discovery', true)
      : plain('errors.signInFailed', true);
  }
  if (error instanceof ComposeError) {
    switch (error.reason) {
      case 'no-recipient':
        return plain('errors.noRecipient');
      case 'invalid-recipients':
        return {
          key: 'errors.invalidRecipients',
          params: { list: error.addresses.join(', ') },
          retry: false,
          signIn: false,
        };
      case 'no-identity':
        return plain('errors.noIdentity');
      case 'no-mailbox':
        return plain('errors.noMailbox.drafts');
    }
  }
  if (error instanceof ExternalApiError) {
    if (error.status === 401) return { key: 'errors.signedOut', retry: false, signIn: true };
    if (error.needsSignIn) return plain('errors.externalReauth');
    if (error.unavailable) return plain('errors.externalUnavailable');
    if (error.status === 404) return plain('errors.notFound');
    if (error.status === 422 || error.status === 400) return plain('errors.externalRefused');
    if (error.status === 429) return plain('errors.rateLimited', true);
    if (error.status >= 500) return plain('errors.server', true);
    return plain('errors.generic', true);
  }
  if (error instanceof AssistantError) {
    switch (error.reason) {
      case 'signed-out':
        return { key: 'errors.signedOut', retry: false, signIn: true };
      case 'rate-limited':
        return plain('errors.assistantRateLimited');
      case 'plan-required':
        return plain('errors.assistantPlanRequired');
      case 'credits-exhausted':
        return plain('errors.assistantCreditsExhausted');
      case 'busy':
        return plain('errors.assistantBusy', true);
      case 'too-large':
        return plain('errors.assistantTooLarge');
      case 'unavailable':
        return plain('errors.assistantUnavailable');
      case 'interrupted':
        return plain('errors.assistantInterrupted', true);
      case 'failed':
        return plain('errors.generic', true);
    }
  }
  return plain('errors.generic', true);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
