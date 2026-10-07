import { describe, expect, it } from 'vitest';
import { mobileConfig } from './config';

describe('mobileConfig', () => {
  it('points at production by default', () => {
    expect(mobileConfig({})).toEqual({
      issuer: 'https://danaco-nexus.pl',
      sessionUrl: 'https://mail.nexus.danaco-core.pl/.well-known/jmap',
      mailTokenUrl: 'https://mail.nexus.danaco-core.pl/v1/me/mail-token',
      clientId: 'nexus-mail-mobile',
      scopes: ['openid', 'email', 'profile', 'offline_access', 'nexus.mail'],
    });
  });

  it('accepts the emulator loopback of the development stack', () => {
    const config = mobileConfig({
      EXPO_PUBLIC_NEXUS_URL: 'http://10.0.2.2:12080/',
      EXPO_PUBLIC_NEXUS_ISSUER: 'http://10.0.2.2:19100',
      EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL: 'http://10.0.2.2:13002/v1/me/mail-token',
    });
    expect(config.sessionUrl).toBe('http://10.0.2.2:12080/.well-known/jmap');
    expect(config.issuer).toBe('http://10.0.2.2:19100');
    expect(config.mailTokenUrl).toBe('http://10.0.2.2:13002/v1/me/mail-token');
  });

  it('rejects plain HTTP to other hosts and invalid URLs', () => {
    expect(() => mobileConfig({ EXPO_PUBLIC_NEXUS_ISSUER: 'http://example.com' })).toThrow(
      'EXPO_PUBLIC_NEXUS_ISSUER',
    );
    expect(() => mobileConfig({ EXPO_PUBLIC_NEXUS_URL: 'not a url' })).toThrow('EXPO_PUBLIC_NEXUS_URL');
    expect(() => mobileConfig({ EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL: 'http://example.com/t' })).toThrow(
      'EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL',
    );
  });
});
