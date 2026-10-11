import { describe, expect, it } from 'vitest';
import { DESKTOP_IDENTITY, desktopEndpoints } from './config.js';

describe('desktopEndpoints', () => {
  it('uses the desktop client of Nexus Home and the production servers', () => {
    expect(desktopEndpoints({})).toMatchObject({
      clientId: 'nexus-mail-desktop',
      redirectUri: DESKTOP_IDENTITY.redirectUri,
      issuer: 'https://danaco-nexus.pl',
      sessionUrl: 'https://mail.nexus.danaco-core.pl/.well-known/jmap',
    });
  });

  it('reads the development overrides and names the variable that is wrong', () => {
    expect(desktopEndpoints({ VITE_NEXUS_URL: 'http://127.0.0.1:12080' }).sessionUrl).toBe(
      'http://127.0.0.1:12080/.well-known/jmap',
    );
    expect(() => desktopEndpoints({ VITE_NEXUS_ISSUER: 'http://example.com' })).toThrow('VITE_NEXUS_ISSUER');
  });
});
