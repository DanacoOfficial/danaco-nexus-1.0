// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-design-system-storybook/.storybook/preview.tsx
// Responsibility:   Implements preview.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Preview } from '@storybook/react-vite';
import '@nexus/tokens/css';
import { baseCss, componentCss } from '@nexus/styles';
import '@nexus/lit';

const style = document.createElement('style');
style.textContent = `${baseCss}\n${componentCss}\nbody { padding: 24px; }`;
document.head.append(style);

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Nexus theme',
      toolbar: {
        title: 'Theme',
        icon: 'paintbrush',
        items: ['light', 'dark', 'amoled', 'midnight'],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [
    (Story, context) => {
      document.documentElement.dataset.nxTheme = String(context.globals.theme ?? 'light');
      return <Story />;
    },
  ],
  parameters: {
    a11y: { test: 'error' },
    controls: { expanded: true },
  },
};

export default preview;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
