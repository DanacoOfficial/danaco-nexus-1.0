import { describe, expect, it } from 'vitest';
import {
  familyPreferences,
  normalizeFilterHost,
  preferenceTagHash,
} from '../../src/sync/family-prefs';

describe('family prefs', () => {
  it('normalizes hosts like the browser', () => {
    expect(normalizeFilterHost(' https://WWW.Example.com/path?q ')).toBe('example.com');
    expect(normalizeFilterHost('kids.example:8080')).toBe('kids.example');
    expect(normalizeFilterHost('http://a.b.example')).toBe('a.b.example');
    for (const bad of [
      '',
      '   ',
      'localhost',
      'ftp://example.com',
      '10.0.0.1',
      '[::1]',
      'bad host.com',
      'http://',
    ]) {
      expect(normalizeFilterHost(bad), bad).toBeUndefined();
    }
  });

  it('writes pref values as JSON and hashes tags like ClientTagHash', () => {
    expect(
      familyPreferences({ mode: 'blocklist', allowedHosts: [], blockedHosts: ['a.example'] }),
    ).toEqual([
      { name: 'nexus.profile.kind', value: '"family"' },
      { name: 'nexus.family.filter_mode', value: '"blocklist"' },
      { name: 'nexus.family.allowed_hosts', value: '[]' },
      { name: 'nexus.family.blocked_hosts', value: '["a.example"]' },
    ]);
    // base64(SHA-1(serialized empty PREFERENCES specifics + name)); 28 characters with padding.
    // Same literal as ProfileKindTest.ServerTagHashMatchesSync in the browser.
    expect(preferenceTagHash('nexus.profile.kind')).toBe('BFONy/e+rUf3EJ/1ky4LTFYJqpc=');
    expect(preferenceTagHash('a')).not.toBe(preferenceTagHash('b'));
  });
});
