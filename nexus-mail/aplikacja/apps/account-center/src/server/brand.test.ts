import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { iconLinks, readLogoMark } from './brand';

function application(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'nm-brand-'));
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(root, 'public', name.split('/').slice(0, -1).join('/')), { recursive: true });
    writeFileSync(join(root, 'public', name), content);
  }
  return root;
}

describe('brand files of the application', () => {
  it('shows no logo and links no icons while nothing was generated', () => {
    const root = application({});
    expect(readLogoMark(root)).toBeNull();
    expect(iconLinks(root)).toEqual({ icon: [] });
  });

  it('reads the mark and links the icons that exist, under the base path', () => {
    const mark = { name: 'Nexus Mail', signet: { viewBox: '0 0 1 1', light: '', dark: '' } };
    const root = application({
      'brand/logo-mark.json': JSON.stringify(mark),
      'icons/favicon.svg': '<svg/>',
      'icons/favicon-dark.svg': '<svg/>',
      'icons/apple-touch-icon.png': 'x',
    });
    expect(readLogoMark(root)).toEqual(mark);
    expect(iconLinks(root)).toEqual({
      icon: [
        { url: '/ustawienia/icons/favicon.svg', type: 'image/svg+xml', media: '(prefers-color-scheme: light)' },
        { url: '/ustawienia/icons/favicon-dark.svg', type: 'image/svg+xml', media: '(prefers-color-scheme: dark)' },
      ],
      apple: '/ustawienia/icons/apple-touch-icon.png',
    });
  });

  it('refuses a damaged mark instead of hiding it', () => {
    const root = application({ 'brand/logo-mark.json': '{' });
    expect(() => readLogoMark(root)).toThrow();
  });
});
