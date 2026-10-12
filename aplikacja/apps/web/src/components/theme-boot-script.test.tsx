// @vitest-environment node
import { THEME_BOOT_SCRIPT } from '@nexus-mail/design-system/web';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ThemeBootScript } from './theme-boot-script';

describe('ThemeBootScript', () => {
  it('writes the script that sets the theme into the page, with the nonce of the page', () => {
    const html = renderToStaticMarkup(<ThemeBootScript nonce="abc123" />);
    expect(html).toContain('nonce="abc123"');
    expect(html).toContain(THEME_BOOT_SCRIPT.slice(0, 40));
  });

  it('works without a nonce', () => {
    expect(renderToStaticMarkup(<ThemeBootScript />)).toContain('<script');
  });
});
