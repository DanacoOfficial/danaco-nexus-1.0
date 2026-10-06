import type { Decorator, Preview } from '@storybook/react-vite';
import '../dist/css/tokens.css';
import '../src/web/styles.css';
import { THEME_NAMES, type ThemeName } from '../src/themes.js';

function isTheme(value: unknown): value is ThemeName {
  return THEME_NAMES.includes(value as ThemeName);
}

/** Sets the theme the same way the applications do: the `data-theme` attribute of the root element. */
const withTheme: Decorator = (Story, context) => {
  const theme: unknown = context.globals['theme'];
  document.documentElement.dataset['theme'] = isTheme(theme) ? theme : 'light';
  document.body.style.background = 'var(--nm-theme-bg-canvas)';
  document.body.style.color = 'var(--nm-theme-text-primary)';
  document.body.style.fontFamily = 'var(--nm-font-family-sans)';
  return Story();
};

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Motyw',
      toolbar: {
        title: 'Motyw',
        icon: 'paintbrush',
        items: THEME_NAMES.map((name) => ({ value: name, title: name })),
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [withTheme],
};

export default preview;
