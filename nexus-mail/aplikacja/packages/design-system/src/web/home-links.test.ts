import { describe, expect, it } from 'vitest';
import { homeRegistrationUrl, homeSecurityUrl } from './home-links.js';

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

describe('homeRegistrationUrl', () => {
  it('points at the registration page on the host of the account page', () => {
    expect(homeRegistrationUrl('https://danaco-nexus.pl/konto')).toBe('https://danaco-nexus.pl/zaloz-konto');
    expect(homeRegistrationUrl('https://home.example.com/konto?lang=pl#profil')).toBe(
      'https://home.example.com/zaloz-konto',
    );
  });
});
