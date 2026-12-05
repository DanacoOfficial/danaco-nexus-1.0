// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/errors-classification.test.ts
// Responsibility:   Implements errors-classification.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapMethodError, MailboxError } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { CryptoError } from './crypto/types.js';
import { AssistantError, describeError, EncryptedMessageError, ExternalApiError } from './errors.js';

describe('failures of the encryption', () => {
  const key = (error: CryptoError) => describeError(error).key;

  it('tells a missing backup from a locked key, and a short passphrase from a wrong one', () => {
    expect(key(new CryptoError('locked'))).toBe('errors.cryptoLocked');
    expect(key(new CryptoError('locked', ['backup']))).toBe('errors.cryptoBackup');
    expect(key(new CryptoError('wrong-passphrase'))).toBe('errors.cryptoPassphrase');
    expect(key(new CryptoError('wrong-passphrase', ['short']))).toBe('errors.cryptoPassphraseShort');
  });

  it('names the recipients that have no key', () => {
    expect(describeError(new CryptoError('no-recipient-key', ['a@x.pl', 'b@x.pl']))).toEqual({
      key: 'errors.cryptoNoRecipientKey',
      params: { addresses: 'a@x.pl, b@x.pl' },
      retry: false,
      signIn: false,
    });
  });

  it('classifies the other reasons, offering a retry only for the key directory', () => {
    expect(key(new CryptoError('no-key'))).toBe('errors.cryptoNoKey');
    expect(key(new CryptoError('not-for-me'))).toBe('errors.cryptoNotForMe');
    expect(key(new CryptoError('invalid-key'))).toBe('errors.cryptoInvalidKey');
    expect(key(new CryptoError('unsupported'))).toBe('errors.cryptoUnsupported');
    expect(key(new CryptoError('unsupported', ['p12-legacy']))).toBe('errors.cryptoP12Legacy');
    expect(key(new CryptoError('damaged'))).toBe('errors.cryptoDamaged');
    expect(describeError(new CryptoError('directory', ['403']))).toMatchObject({ key: 'errors.cryptoDirectory', retry: true });
    expect(describeError(new CryptoError('no-key')).retry).toBe(false);
  });

  it('explains that the assistant does not read encrypted messages', () => {
    expect(describeError(new EncryptedMessageError())).toEqual({ key: 'errors.assistantEncrypted', retry: false, signIn: false });
  });
});

describe('failures of folders and JMAP methods', () => {
  it('tells a folder that is not empty from a bad name and from any other refusal', () => {
    expect(describeError(new MailboxError('mailboxHasEmail', null)).key).toBe('errors.folderNotEmpty');
    expect(describeError(new MailboxError('mailboxHasChild', 'x')).key).toBe('errors.folderNotEmpty');
    expect(describeError(new MailboxError('invalidProperties', null)).key).toBe('errors.folderName');
    expect(describeError(new MailboxError('invalidArguments', null)).key).toBe('errors.folderName');
    expect(describeError(new MailboxError('forbidden', null)).key).toBe('errors.folderRefused');
  });

  it('maps the method errors the person can act on and offers a retry for the temporary ones', () => {
    expect(describeError(new JmapMethodError('Email/set', 'tooLarge'))).toMatchObject({ key: 'errors.tooLarge', retry: false });
    expect(describeError(new JmapMethodError('Email/set', 'notFound')).key).toBe('errors.notFound');
    expect(describeError(new JmapMethodError('Email/set', 'forbidden')).key).toBe('errors.forbidden');
    expect(describeError(new JmapMethodError('Email/set', 'rateLimit'))).toMatchObject({ key: 'errors.rateLimited', retry: true });
    expect(describeError(new JmapMethodError('Email/set', 'serverUnavailable'))).toMatchObject({ key: 'errors.server', retry: true });
  });
});

describe('failures of accounts at other providers', () => {
  const key = (status: number, type = 'about:blank') => describeError(new ExternalApiError(status, type));

  it('reads the problem type', () => {
    expect(new ExternalApiError(409, 'https://x/external-account/auth').needsSignIn).toBe(true);
    expect(new ExternalApiError(409, 'https://x/other').needsSignIn).toBe(false);
    for (const slug of ['external-accounts-unavailable', 'provider-not-configured', 'external-account-limit']) {
      expect(new ExternalApiError(409, `https://x/${slug}`).unavailable).toBe(true);
    }
    expect(new ExternalApiError(409, 'https://x/other').unavailable).toBe(false);
  });

  it('sends the person to sign in, to the provider, or explains the refusal', () => {
    expect(key(401)).toEqual({ key: 'errors.signedOut', retry: false, signIn: true });
    expect(key(409, 'https://x/external-account/auth').key).toBe('errors.externalReauth');
    expect(key(409, 'https://x/provider-not-configured').key).toBe('errors.externalUnavailable');
    expect(key(404).key).toBe('errors.notFound');
    expect(key(422).key).toBe('errors.externalRefused');
    expect(key(400).key).toBe('errors.externalRefused');
    expect(key(429)).toMatchObject({ key: 'errors.rateLimited', retry: true });
    expect(key(503)).toMatchObject({ key: 'errors.server', retry: true });
    expect(key(418)).toMatchObject({ key: 'errors.generic', retry: true });
  });
});

describe('failures of the assistant', () => {
  it('explains a request that is too large', () => {
    expect(describeError(new AssistantError('too-large')).key).toBe('errors.assistantTooLarge');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
