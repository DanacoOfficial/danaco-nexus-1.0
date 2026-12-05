// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/errors.test.ts
// Responsibility:   Implements errors.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapMethodError, JmapNetworkError, JmapRequestError } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import {
  AssistantError,
  ComposeError,
  describeError,
  KeychainError,
  NeedsConnectionError,
  SignedOutError,
} from './errors.js';
import { NoMailboxError } from './mail-token.js';
import { OidcError } from './oidc.js';

describe('describeError', () => {
  it('sends the person to sign-in when the session is gone', () => {
    expect(describeError(new SignedOutError())).toMatchObject({ key: 'errors.signedOut', signIn: true });
    expect(describeError(new JmapRequestError(401, 'unauthorized'))).toMatchObject({ signIn: true });
    expect(describeError(new AssistantError('signed-out'))).toMatchObject({ signIn: true });
  });

  it('classifies request failures by status', () => {
    expect(describeError(new JmapRequestError(403, 'forbidden')).key).toBe('errors.forbidden');
    expect(describeError(new JmapRequestError(413, 'tooLarge')).key).toBe('errors.tooLarge');
    expect(describeError(new JmapRequestError(429, 'limit'))).toMatchObject({
      key: 'errors.rateLimited',
      retry: true,
    });
    expect(describeError(new JmapRequestError(502, 'bad'))).toMatchObject({
      key: 'errors.server',
      retry: true,
    });
    expect(describeError(new JmapRequestError(400, 'bad'))).toMatchObject({
      key: 'errors.generic',
      retry: true,
    });
  });

  it('classifies network, method, mailbox and sign-in problems', () => {
    expect(describeError(new JmapNetworkError(new Error('x')))).toMatchObject({
      key: 'errors.network',
      retry: true,
    });
    // The mailbox has no limit to run into (decision 37): a refusal of that kind is an ordinary failure.
    expect(describeError(new JmapMethodError('Email/set', 'overQuota')).key).toBe('errors.generic');
    expect(describeError(new JmapMethodError('Email/set', 'weird')).key).toBe('errors.generic');
    expect(describeError(new NoMailboxError()).key).toBe('errors.noMailbox');
    expect(describeError(new KeychainError('locked')).key).toBe('errors.keychain');
    expect(describeError(new NeedsConnectionError())).toMatchObject({
      key: 'errors.needsConnection',
      retry: true,
    });
    expect(describeError(new OidcError('discovery', 'x')).key).toBe('errors.discovery');
    expect(describeError(new OidcError('denied', 'x')).key).toBe('errors.signInFailed');
  });

  it('explains compose and assistant failures', () => {
    expect(describeError(new ComposeError('no-recipient')).key).toBe('errors.noRecipient');
    expect(describeError(new ComposeError('invalid-recipients', ['a@', 'b'])).params).toEqual({
      list: 'a@, b',
    });
    expect(describeError(new ComposeError('no-identity')).key).toBe('errors.noIdentity');
    expect(describeError(new ComposeError('no-mailbox')).key).toBe('errors.noMailbox.drafts');
    expect(describeError(new AssistantError('rate-limited')).key).toBe('errors.assistantRateLimited');
    expect(describeError(new AssistantError('unavailable')).key).toBe('errors.assistantUnavailable');
    expect(describeError(new AssistantError('plan-required')).key).toBe('errors.assistantPlanRequired');
    expect(describeError(new AssistantError('credits-exhausted')).key).toBe(
      'errors.assistantCreditsExhausted',
    );
    expect(describeError(new AssistantError('busy'))).toMatchObject({
      key: 'errors.assistantBusy',
      retry: true,
    });
    expect(describeError(new AssistantError('interrupted')).retry).toBe(true);
    expect(describeError(new AssistantError('failed')).key).toBe('errors.generic');
  });

  it('never leaks technical text for unknown failures', () => {
    expect(describeError(new Error('ECONNRESET at socket'))).toEqual({
      key: 'errors.generic',
      retry: true,
      signIn: false,
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
