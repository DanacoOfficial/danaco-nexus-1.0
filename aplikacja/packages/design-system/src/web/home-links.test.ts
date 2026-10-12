import { describe, expect, it } from 'vitest';
import { homeSecurityUrl } from './home-links.js';

describe('homeSecurityUrl', () => {
  it('points at the security section of the account page', () => {
    expect(homeSecurityUrl('https://danaco-nexus.pl/konto')).toBe('https://danaco-nexus.pl/konto#bezpieczenstwo');
  });

  it('replaces another section and keeps the query', () => {
    expect(homeSecurityUrl('https://home.example.com/konto?lang=pl#profil')).toBe(
      'https://home.example.com/konto?lang=pl#bezpieczenstwo',
    );
  });
});
