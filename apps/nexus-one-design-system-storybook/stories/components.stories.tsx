// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-design-system-storybook/stories/components.stories.tsx
// Responsibility:   Implements components.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { createElement, type ComponentType, type JSX } from 'react';
import * as Nx from '@nexus/react';
import { gallery, type Sample } from '../../../tests/nexus-one-design-system/visual/fixture/gallery';

/**
 * Every component state from the shared gallery, rendered by both libraries side by side.
 * The left column is @nexus/react, the right column is @nexus/lit; they must look identical
 * (enforced by the Playwright visual suite).
 */
const reactComponents: Record<string, ComponentType<Record<string, unknown>>> = {
  button: Nx.Button as never,
  'text-field': Nx.TextField as never,
  select: Nx.Select as never,
  checkbox: Nx.Checkbox as never,
  switch: Nx.Switch as never,
  badge: Nx.Badge as never,
  avatar: Nx.Avatar as never,
  spinner: Nx.Spinner as never,
  progress: Nx.Progress as never,
  alert: Nx.Alert as never,
  card: Nx.Card as never,
  'empty-state': Nx.EmptyState as never,
  tabs: Nx.Tabs as never,
  toast: Nx.Toast as never,
  menu: Nx.Menu as never,
  dialog: Nx.Dialog as never,
};

const noop = () => undefined;

function LitSample({ sample }: { sample: Sample }) {
  const assignProperties = (element: (HTMLElement & Record<string, unknown>) | null) => {
    if (!element) return;
    for (const [key, value] of Object.entries(sample.props)) element[key] = value;
  };
  return createElement(`nx-${sample.component}`, { ref: assignProperties }, sample.text);
}

function Section({ section }: { section: string }) {
  const samples = gallery[section] ?? [];
  const column = (title: string, render: (s: Sample, i: number) => JSX.Element) => (
    <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
      <h3
        style={{ margin: 0, font: 'var(--nx-typography-label)', color: 'var(--nx-color-fg-muted)' }}
      >
        {title}
      </h3>
      {samples.filter((s) => s.component !== 'dialog').map(render)}
    </div>
  );
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 32 }}>
      {column('@nexus/react', (sample, i) => {
        const Component = reactComponents[sample.component]!;
        return (
          <div key={i}>
            <Component
              {...sample.props}
              onChange={noop}
              onSelect={noop}
              onClose={noop}
              onDismiss={noop}
            >
              {sample.text}
            </Component>
          </div>
        );
      })}
      {column('@nexus/lit', (sample, i) => (
        <div key={i}>
          <LitSample sample={sample} />
        </div>
      ))}
    </div>
  );
}

const meta: Meta<typeof Section> = { title: 'Components/Gallery', component: Section };
export default meta;
type Story = StoryObj<typeof Section>;

export const Buttons: Story = { args: { section: 'button' } };
export const Fields: Story = { args: { section: 'field' } };
export const Choices: Story = { args: { section: 'choice' } };
export const Display: Story = { args: { section: 'display' } };
export const Feedback: Story = { args: { section: 'feedback' } };
export const Cards: Story = { args: { section: 'card' } };
export const Tabs: Story = { args: { section: 'tabs' } };
export const Menu: Story = { args: { section: 'menu' } };
export const Toasts: Story = { args: { section: 'toast' } };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
