// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/tokens.stories.tsx
// Responsibility:   Implements tokens.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { resolveTheme, THEME_NAMES, type ThemeName } from './themes.js';

/** CSS variable of a token path, as Style Dictionary names it: `theme.accent.onFill` → `--nm-theme-accent-on-fill`. */
function cssVariable(path: string): string {
  return `--nm-${path
    .replace(/\./g, '-')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()}`;
}

function display(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : JSON.stringify(value);
}

const cell = { padding: '4px 8px', borderBottom: '1px solid var(--nm-theme-border-default)' } as const;

function TokenTable({ theme, prefix }: { theme: ThemeName; prefix: string }) {
  const tokens = [...resolveTheme(theme).values()].filter((token) => token.path.startsWith(prefix));
  return (
    <table style={{ borderCollapse: 'collapse', fontSize: 'var(--nm-font-size-sm)', width: '100%' }}>
      <thead>
        <tr>
          <th style={{ ...cell, textAlign: 'left' }}>Token</th>
          <th style={{ ...cell, textAlign: 'left' }}>Zmienna CSS</th>
          <th style={{ ...cell, textAlign: 'left' }}>Wartość</th>
          <th style={{ ...cell, textAlign: 'left' }}>Podgląd</th>
        </tr>
      </thead>
      <tbody>
        {tokens.map((token) => {
          const variable = cssVariable(token.path);
          return (
            <tr key={token.path}>
              <td style={cell}>{token.path}</td>
              <td style={{ ...cell, fontFamily: 'var(--nm-font-family-mono)' }}>{variable}</td>
              <td style={{ ...cell, fontFamily: 'var(--nm-font-family-mono)' }}>{display(token.value)}</td>
              <td style={cell}>
                <TokenPreview type={token.type} variable={variable} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function TokenPreview({ type, variable }: { type: string | undefined; variable: string }) {
  const value = `var(${variable})`;
  if (type === 'color') {
    return (
      <span
        style={{
          display: 'inline-block',
          width: 40,
          height: 20,
          borderRadius: 'var(--nm-radius-sm)',
          border: '1px solid var(--nm-theme-border-default)',
          background: value,
        }}
      />
    );
  }
  if (variable.startsWith('--nm-space-')) {
    return (
      <span
        style={{
          display: 'inline-block',
          height: 8,
          width: value,
          background: 'var(--nm-theme-accent-fill)',
        }}
      />
    );
  }
  if (variable.startsWith('--nm-font-size-')) return <span style={{ fontSize: value }}>Aa Żółć</span>;
  if (variable.startsWith('--nm-font-weight-')) return <span style={{ fontWeight: value }}>Aa Żółć</span>;
  if (variable.startsWith('--nm-font-family-'))
    return <span style={{ fontFamily: value }}>Aa Żółć 0123</span>;
  return null;
}

function ThemeTokens({ theme, prefix }: { theme: ThemeName; prefix: string }) {
  return (
    <div
      data-theme={theme}
      style={{
        padding: 16,
        background: 'var(--nm-theme-bg-canvas)',
        color: 'var(--nm-theme-text-primary)',
        fontFamily: 'var(--nm-font-family-sans)',
      }}
    >
      <h2 style={{ fontSize: 'var(--nm-font-size-xl)', marginTop: 0 }}>
        Motyw {theme}: {prefix}
      </h2>
      <TokenTable theme={theme} prefix={prefix} />
    </div>
  );
}

const meta = {
  title: 'Tokeny',
  component: ThemeTokens,
  args: { theme: 'light', prefix: 'theme.' },
  argTypes: { theme: { control: 'select', options: THEME_NAMES } },
} satisfies Meta<typeof ThemeTokens>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Semantic colours (backgrounds, text, accent, borders) of the chosen theme. */
export const SemanticColors: Story = { args: { prefix: 'theme.' } };

export const Palette: Story = { args: { prefix: 'color.' } };

export const Typography: Story = { args: { prefix: 'font.' } };

export const Spacing: Story = { args: { prefix: 'space.' } };

/** The semantic colours of all four themes side by side. */
export const AllThemes: Story = {
  render: (args) => (
    <div style={{ display: 'grid', gap: 16 }}>
      {THEME_NAMES.map((theme) => (
        <ThemeTokens key={theme} theme={theme} prefix={args.prefix} />
      ))}
    </div>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
