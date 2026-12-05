// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/pressed-feedback.test.tsx
// Responsibility:   Implements pressed-feedback.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button } from './button.js';
import { Select } from './select.js';
import { fixtureTokens } from './test-support/tokens.js';
import { createNativeTheme, ThemeProvider } from './theme.js';
import { Toolbar, ToolbarButton } from './toolbar.js';

/** The style every pressable asked for, resolved for a touch that is on or off. */
const touch = vi.hoisted(() => ({
  touching: false,
  seen: [] as { name: unknown; style: unknown }[],
}));

vi.mock('react-native', async () => {
  const stub = await import('./test-support/react-native-stub.js');
  const { createElement } = await import('react');
  return {
    ...stub,
    Pressable: (props: Record<string, unknown>) => {
      const { style, ...rest } = props;
      const resolved =
        typeof style === 'function'
          ? (style as (state: { pressed: boolean }) => unknown)({ pressed: touch.touching })
          : style;
      touch.seen.push({ name: props['accessibilityLabel'], style: resolved });
      return createElement(stub.Pressable as never, rest);
    },
  };
});

beforeEach(() => {
  touch.touching = false;
  touch.seen.length = 0;
});

afterEach(() => {
  cleanup();
});

const theme = createNativeTheme('light', fixtureTokens('light'));
const renderThemed = (ui: ReactElement) => render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

/** The style of the pressable with this name, with arrays and false values folded into one object. */
function styleOf(name: string): Record<string, unknown> {
  const entry = [...touch.seen].reverse().find((candidate) => candidate.name === name);
  const merged: Record<string, unknown> = {};
  const fold = (style: unknown): void => {
    if (Array.isArray(style)) style.forEach(fold);
    else if (style && typeof style === 'object') Object.assign(merged, style);
  };
  fold(entry?.style);
  return merged;
}

describe('feedback of a touch on a toolbar button', () => {
  const toolbar = (props: { pressed?: boolean; disabled?: boolean }) =>
    renderThemed(
      <Toolbar label="Formatowanie">
        <ToolbarButton title="B" label="Pogrubienie" onPress={() => undefined} {...props} />
      </Toolbar>,
    );

  it('marks a switched-on button and leaves a plain one without a background', () => {
    toolbar({ pressed: true });
    expect(styleOf('Pogrubienie')['backgroundColor']).toBe(theme.color.selected);
    cleanup();
    toolbar({});
    expect(styleOf('Pogrubienie')).not.toHaveProperty('backgroundColor');
  });

  it('highlights the button under the finger, over the switched-on look', () => {
    touch.touching = true;
    toolbar({ pressed: true });
    expect(styleOf('Pogrubienie')['backgroundColor']).toBe(theme.color.hover);
  });

  it('dims a disabled button', () => {
    toolbar({ disabled: true });
    expect(styleOf('Pogrubienie')['opacity']).toBe(0.5);
    cleanup();
    toolbar({});
    expect(styleOf('Pogrubienie')).not.toHaveProperty('opacity');
  });
});

describe('feedback of a touch on a button', () => {
  it('dims a button while it is pressed', () => {
    renderThemed(<Button title="Wyślij" onPress={() => undefined} />);
    expect(styleOf('Wyślij')).not.toHaveProperty('opacity');
    cleanup();
    touch.touching = true;
    renderThemed(<Button title="Wyślij" onPress={() => undefined} />);
    expect(styleOf('Wyślij')['opacity']).toBe(0.85);
  });

  it('dims a disabled button more than a pressed one', () => {
    touch.touching = true;
    renderThemed(<Button title="Wyślij" disabled onPress={() => undefined} />);
    expect(styleOf('Wyślij')['opacity']).toBe(0.5);
  });
});

describe('Select without a value', () => {
  const options = [{ value: 'a', label: 'Odebrane' }];

  it('shows an empty field when there is neither a value nor a placeholder', () => {
    renderThemed(
      <Select
        label="Folder"
        value={null}
        options={options}
        closeLabel="Zamknij"
        onChange={() => undefined}
      />,
    );
    expect(screen.getByRole('button', { name: 'Folder' }).textContent).toBe('▾');
  });

  it('closes the list with its close button without choosing anything', () => {
    const onChange = vi.fn();
    renderThemed(
      <Select label="Folder" value={null} options={options} closeLabel="Zamknij" onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Folder' }));
    expect(screen.getByRole('radio', { name: 'Odebrane' })).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Zamknij' })[0] as HTMLElement);
    expect(screen.queryByRole('radio')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
