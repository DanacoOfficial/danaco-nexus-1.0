import { themes } from '@nexus-mail/design-system/native';

/** Colours of the mobile screens, taken from the design-system themes shared with the webmail. */
export interface Palette {
  background: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  onAccent: string;
  danger: string;
}

export function palette(scheme: string | null | undefined): Palette {
  const theme = themes[scheme === 'dark' ? 'dark' : 'light'];
  const color = (path: keyof typeof theme) => String(theme[path]);
  return {
    background: color('theme.bg.canvas'),
    text: color('theme.text.primary'),
    muted: color('theme.text.secondary'),
    border: color('theme.border.default'),
    accent: color('theme.accent.fill'),
    onAccent: color('theme.accent.onFill'),
    danger: color('theme.text.danger'),
  };
}
