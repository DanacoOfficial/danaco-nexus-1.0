import { describe, expect, it } from 'vitest';
import { MOBILE_IDENTITY, mobileEndpoints } from './config';

describe('mobileEndpoints', () => {
  it('uses the mobile client of Nexus Home and production servers by default', () => {
    expect(mobileEndpoints({})).toMatchObject({
      clientId: 'nexus-mail-mobile',
      redirectUri: MOBILE_IDENTITY.redirectUri,
      issuer: 'https://danaco-nexus.pl',
      mailTokenUrl: 'https://mail.nexus.danaco-core.pl/v1/me/mail-token',
    });
  });

  it('accepts the emulator host of the development stack and names a wrong variable', () => {
    expect(mobileEndpoints({ EXPO_PUBLIC_NEXUS_URL: 'http://10.0.2.2:12080/' }).sessionUrl).toBe(
      'http://10.0.2.2:12080/.well-known/jmap',
    );
    expect(() => mobileEndpoints({ EXPO_PUBLIC_NEXUS_ISSUER: 'http://example.com' })).toThrow(
      'EXPO_PUBLIC_NEXUS_ISSUER',
    );
  });
});
