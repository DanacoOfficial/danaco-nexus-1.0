import { describe, expect, it } from 'vitest';
import { pickLocale, translator } from '../src/i18n';

describe('i18n', () => {
  it('prefers the account language, then the browser, then English', () => {
    expect(pickLocale('pl', ['en-US'])).toBe('pl');
    expect(pickLocale(undefined, ['de-DE', 'pl-PL'])).toBe('pl');
    expect(pickLocale('fr', ['de'])).toBe('en');
  });

  it('interpolates values and keeps unknown placeholders visible', () => {
    const pl = translator('pl');
    expect(pl.t('register.sentBody', { email: 'a@b.pl' })).toContain('a@b.pl');
    expect(pl.t('signin.sso')).toBe('Kontynuuj przez {name}');
  });

  it('translates known problem codes and falls back to the API text', () => {
    expect(translator('en').problem('invalid_credentials', 'x')).toBe(
      'E-mail or password is incorrect.',
    );
    expect(translator('pl').problem('something_new', 'API text')).toBe('API text');
  });

  it('formats dates, numbers, money and sizes for the locale', () => {
    const en = translator('en');
    expect(en.bytes(512)).toBe('512 B');
    expect(en.bytes(5 * 1024 ** 3)).toBe('5 GB');
    expect(en.bytes(1024 ** 6)).toBe('1,048,576 TB');
    expect(en.number(100000)).toBe('100,000');
    expect(en.money(399)).toBe('€3.99');
    expect(en.date('2026-09-01T10:00:00.000Z')).toMatch(/2026/);
    expect(translator('pl').bytes(1536)).toBe('1,5 KB');
  });
});
