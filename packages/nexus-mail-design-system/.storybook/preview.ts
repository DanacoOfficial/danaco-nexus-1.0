// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/.storybook/preview.ts
// Responsibility:   Implements preview.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
