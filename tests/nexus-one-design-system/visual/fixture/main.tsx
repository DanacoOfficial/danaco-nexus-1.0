// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-one-design-system/visual/fixture/main.tsx
// Responsibility:   Implements main.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import '@fontsource-variable/inter';
import '@nexus/tokens/css';
import { baseCss, componentCss } from '@nexus/styles';
import '@nexus/lit';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import * as Nx from '@nexus/react';
import { gallery, type Sample } from './gallery';

const params = new URLSearchParams(location.search);
const impl = params.get('impl') ?? 'lit';
const section = params.get('section') ?? 'button';
document.documentElement.dataset.nxTheme = params.get('theme') ?? 'light';

// A bundled font makes screenshots independent of the fonts installed on the machine.
const fixtureCss = `
  :root { --nx-font-family-sans: 'Inter Variable', sans-serif; }
  :root { --nx-typography-body: 400 14px/20px var(--nx-font-family-sans); --nx-typography-label: 500 13px/16px var(--nx-font-family-sans);
          --nx-typography-caption: 400 12px/16px var(--nx-font-family-sans); --nx-typography-title: 600 18px/24px var(--nx-font-family-sans);
          --nx-typography-title-sm: 600 15px/20px var(--nx-font-family-sans); --nx-typography-body-sm: 400 13px/18px var(--nx-font-family-sans);
          --nx-typography-headline: 600 28px/36px var(--nx-font-family-sans); }
  *, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }
  body { padding: 24px; }
  #root { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; width: 720px; }
  .sample { display: block; }
  .sample.wide { width: 340px; }
`;
const style = document.createElement('style');
style.textContent = `${baseCss}\n${fixtureCss}`;
document.head.append(style);
if (impl === 'react') {
  const components = document.createElement('style');
  components.textContent = componentCss;
  document.head.append(components);
}

const wide = new Set([
  'text-field',
  'select',
  'alert',
  'card',
  'empty-state',
  'tabs',
  'progress',
  'menu',
]);
const root = document.getElementById('root')!;
const samples = gallery[section] ?? [];

function renderLit(sample: Sample): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = wide.has(sample.component) ? 'sample wide' : 'sample';
  const element = document.createElement(`nx-${sample.component}`) as HTMLElement &
    Record<string, unknown>;
  for (const [key, value] of Object.entries(sample.props)) element[key] = value;
  if (sample.text) element.textContent = sample.text;
  wrapper.append(element);
  return wrapper;
}

const reactComponents: Record<string, React.ComponentType<Record<string, unknown>>> = {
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
const handlers: Record<string, Record<string, () => undefined>> = {
  tabs: { onChange: noop },
  menu: { onSelect: noop, onClose: noop },
  dialog: { onClose: noop },
  toast: { onDismiss: noop },
};

function ReactSample({ sample }: { sample: Sample }) {
  const Component = reactComponents[sample.component]!;
  const props: Record<string, unknown> = { ...sample.props, ...handlers[sample.component] };
  return (
    <div className={wide.has(sample.component) ? 'sample wide' : 'sample'}>
      <Component {...props}>{sample.text}</Component>
    </div>
  );
}

if (impl === 'react') {
  createRoot(root).render(
    <>
      {samples.map((sample, index) => (
        <ReactSample key={index} sample={sample} />
      ))}
    </>,
  );
} else {
  root.append(...samples.map(renderLit));
}

// Tab panels, so that tab lists reference real elements as they do in pages.
if (section === 'tabs') {
  const panels = document.createElement('div');
  panels.className = 'sample wide';
  panels.innerHTML = ['general', 'privacy', 'sync']
    .map(
      (id) =>
        `<div role="tabpanel" id="panel-${id}" aria-label="${id}" ${id === 'privacy' ? '' : 'hidden'}>Panel ${id}</div>`,
    )
    .join('');
  root.after(panels);
  // Lit links panels after its update; re-render once they exist.
  root
    .querySelectorAll('nx-tabs')
    .forEach((tabs) => (tabs as HTMLElement & { requestUpdate(): void }).requestUpdate());
}

await document.fonts.ready;
await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
document.body.dataset.ready = 'true';

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
