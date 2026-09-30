import { themes } from '@nexus-mail/design-system/native';
import { describe, expect, it } from 'vitest';
import { palette } from './theme';

describe('palette', () => {
  it('follows the system scheme with the shared themes', () => {
    expect(palette('dark').background).toBe(themes.dark['theme.bg.canvas']);
    expect(palette('light').accent).toBe(themes.light['theme.accent.fill']);
  });

  it('uses the light theme when the scheme is unknown', () => {
    expect(palette(null)).toEqual(palette('light'));
    expect(palette(undefined).text).toBe(themes.light['theme.text.primary']);
  });
});
