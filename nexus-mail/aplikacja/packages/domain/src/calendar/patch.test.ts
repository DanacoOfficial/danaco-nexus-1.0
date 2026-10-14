import { describe, expect, it } from 'vitest';
import { changesBetween } from './patch.js';

describe('changesBetween', () => {
  it('lists changed, added and removed properties', () => {
    expect(
      changesBetween(
        { id: 'e1', uid: 'u', title: 'A', duration: 'PT1H', locations: { l: { name: 'x' } } },
        { title: 'B', duration: 'PT1H', description: 'opis' },
      ),
    ).toEqual({ title: 'B', description: 'opis', locations: null });
  });

  it('compares nested values by content and leaves server properties alone', () => {
    expect(
      changesBetween(
        { participants: { p: { name: 'A' } }, updated: '1', created: '0' },
        { participants: { p: { name: 'A' } }, updated: '2', uid: 'nowy' },
      ),
    ).toEqual({});
  });
});
