import { describe, expect, it } from 'vitest';
import { localeFromLanguage, messages } from './messages';

describe('interface texts', () => {
  it('picks the language from Accept-Language, Polish by default', () => {
    expect(localeFromLanguage('en-GB,en;q=0.9')).toBe('en');
    expect(localeFromLanguage('pl-PL')).toBe('pl');
    expect(localeFromLanguage(null)).toBe('pl');
    expect(localeFromLanguage(undefined)).toBe('pl');
  });

  it('has the same keys in every language', () => {
    expect(Object.keys(messages('en')).sort()).toEqual(Object.keys(messages('pl')).sort());
    expect(messages('en').send).toBe('Send');
    expect(messages('pl').send).toBe('Wyślij');
  });
});
