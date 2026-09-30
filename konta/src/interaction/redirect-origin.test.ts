import { describe, expect, it } from 'vitest';
import { redirectOrigin } from './interaction.controller.js';

describe('redirect origin for form-action', () => {
  it('allows web origins of the redirect URI only', () => {
    expect(redirectOrigin({ redirect_uri: 'https://mail.example.com/auth/callback' })).toBe(
      'https://mail.example.com',
    );
    expect(redirectOrigin({ redirect_uri: 'http://127.0.0.1:13100/auth/callback' })).toBe(
      'http://127.0.0.1:13100',
    );
    // Native apps use private-use schemes; no web origin is added for them.
    expect(redirectOrigin({ redirect_uri: 'pl.danaco.nexus.mail:/callback' })).toBeNull();
    expect(redirectOrigin({ redirect_uri: 'not a url' })).toBeNull();
    expect(redirectOrigin({})).toBeNull();
  });
});
