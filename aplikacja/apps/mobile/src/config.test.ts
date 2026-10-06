import { describe, expect, it } from 'vitest';
import { mobileConfig } from './config';

describe('mobileConfig', () => {
  it('points at production by default', () => {
    expect(mobileConfig({})).toEqual({
      issuer: 'https://konto.nexus.danaco-core.pl',
      sessionUrl: 'https://mail.nexus.danaco-core.pl/.well-known/jmap',
      resource: 'urn:nexus:mail',
      clientId: 'nexus-mobile',
      scopes: ['openid', 'email', 'profile', 'offline_access', 'mail'],
    });
  });

  it('accepts the emulator loopback of the development stack', () => {
    const config = mobileConfig({
      EXPO_PUBLIC_NEXUS_URL: 'http://10.0.2.2:12080/',
      EXPO_PUBLIC_NEXUS_ISSUER: 'http://10.0.2.2:13001',
    });
    expect(config.sessionUrl).toBe('http://10.0.2.2:12080/.well-known/jmap');
    expect(config.issuer).toBe('http://10.0.2.2:13001');
  });

  it('rejects plain HTTP to other hosts and invalid URLs', () => {
    expect(() => mobileConfig({ EXPO_PUBLIC_NEXUS_ISSUER: 'http://example.com' })).toThrow(
      'EXPO_PUBLIC_NEXUS_ISSUER',
    );
    expect(() => mobileConfig({ EXPO_PUBLIC_NEXUS_URL: 'not a url' })).toThrow('EXPO_PUBLIC_NEXUS_URL');
  });
});
