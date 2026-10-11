import { describe, expect, it } from 'vitest';
import { messages } from '../i18n/messages';
import { signInFailureText } from './sign-in-failure';

describe('signInFailureText', () => {
  const t = messages('pl');

  it('explains the refusals a person can act on', () => {
    expect(signInFailureText(t, 'login_expired')).toBe(t.signInExpired);
    expect(signInFailureText(t, 'access_denied')).toBe(t.signInDenied);
  });

  it('uses the general sentence for technical codes and shows no code', () => {
    for (const code of ['missing_code', 'state_mismatch', 'invalid_id_token', 'token_error', undefined, null, '']) {
      expect(signInFailureText(t, code)).toBe(t.signInFailed);
    }
  });

  it('never repeats text carried by a link', () => {
    const text = signInFailureText(t, 'Zadzwoń pod numer 600 000 000');
    expect(text).toBe(t.signInFailed);
    expect(text).not.toContain('600');
    expect(signInFailureText(t, '__proto__')).toBe(t.signInFailed);
    expect(signInFailureText(t, 'toString')).toBe(t.signInFailed);
  });

  it('speaks English to an English page', () => {
    expect(signInFailureText(messages('en'), 'login_expired')).toBe(messages('en').signInExpired);
  });
});
