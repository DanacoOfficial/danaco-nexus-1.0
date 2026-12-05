// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-design-system-storybook/stories/foundations.stories.tsx
// Responsibility:   Implements foundations.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { themes, tokens, type ThemeName } from '@nexus/tokens';
import { evaluateTheme } from '@nexus/tokens/contrast';

function ColorTable({ theme }: { theme: ThemeName }) {
  const colors = Object.entries(themes[theme]).filter(
    ([path]) => path.startsWith('color.') && !path.startsWith('color.shadow'),
  );
  const results = evaluateTheme(theme, themes[theme] as Record<string, string>);
  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
          gap: 12,
        }}
      >
        {colors.map(([path, value]) => (
          <figure key={path} style={{ margin: 0 }}>
            <div
              style={{
                height: 48,
                borderRadius: 8,
                background: value,
                border: '1px solid var(--nx-color-border-default)',
              }}
            />
            <figcaption style={{ font: 'var(--nx-typography-caption)' }}>
              <code>{path}</code>
              <br />
              {value}
            </figcaption>
          </figure>
        ))}
      </div>
      <table style={{ font: 'var(--nx-typography-body-sm)', borderCollapse: 'collapse' }}>
        <caption style={{ textAlign: 'start', font: 'var(--nx-typography-title-sm)' }}>
          WCAG 2.2 contrast pairs ({theme})
        </caption>
        <thead>
          <tr>
            <th scope="col">Foreground</th>
            <th scope="col">Background</th>
            <th scope="col">Ratio</th>
            <th scope="col">Minimum</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => (
            <tr key={`${r.foreground}-${r.background}`}>
              <td>{r.foreground}</td>
              <td>{r.background}</td>
              <td>{r.ratio.toFixed(2)}</td>
              <td>{r.minimum}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Scale({ prefix }: { prefix: string }) {
  const entries = Object.entries(tokens).filter(([path]) => path.startsWith(prefix));
  return (
    <dl
      style={{
        display: 'grid',
        gridTemplateColumns: 'max-content 1fr',
        gap: '4px 24px',
        font: 'var(--nx-typography-body-sm)',
      }}
    >
      {entries.map(([path, value]) => (
        <div key={path} style={{ display: 'contents' }}>
          <dt>
            <code>{path}</code>
          </dt>
          <dd style={{ margin: 0 }}>{String(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

const meta: Meta = { title: 'Foundations/Tokens' };
export default meta;

export const LightColors: StoryObj = { render: () => <ColorTable theme="light" /> };
export const DarkColors: StoryObj = { render: () => <ColorTable theme="dark" /> };
export const AmoledColors: StoryObj = { render: () => <ColorTable theme="amoled" /> };
export const MidnightColors: StoryObj = { render: () => <ColorTable theme="midnight" /> };
export const Spacing: StoryObj = { render: () => <Scale prefix="space." /> };
export const Radius: StoryObj = { render: () => <Scale prefix="radius." /> };
export const Typography: StoryObj = { render: () => <Scale prefix="typography." /> };
export const Motion: StoryObj = { render: () => <Scale prefix="motion." /> };
export const ZIndex: StoryObj = { render: () => <Scale prefix="z-index." /> };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
