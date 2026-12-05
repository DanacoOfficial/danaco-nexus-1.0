// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/navigation.test.tsx
// Responsibility:   Implements navigation.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Tabs, type TabItem } from './tabs.js';
import { Toolbar, ToolbarButton, ToolbarSeparator } from './toolbar.js';

afterEach(cleanup);

describe('Toolbar', () => {
  function Example() {
    const [bold, setBold] = useState(false);
    return (
      <Toolbar label="Formatowanie">
        <ToolbarButton
          label="Pogrubienie"
          pressed={bold}
          onClick={() => {
            setBold(!bold);
          }}
        >
          B
        </ToolbarButton>
        <ToolbarSeparator />
        <ToolbarButton>Lista</ToolbarButton>
        <ToolbarButton disabled>Obraz</ToolbarButton>
        <ToolbarButton>Link</ToolbarButton>
      </Toolbar>
    );
  }

  it('is a named toolbar with one tab stop', () => {
    render(<Example />);
    expect(screen.getByRole('toolbar', { name: 'Formatowanie' }).getAttribute('aria-orientation')).toBe(
      'horizontal',
    );
    const stops = screen
      .getAllByRole('button')
      .filter((button) => !(button as HTMLButtonElement).disabled && button.tabIndex === 0);
    expect(stops).toHaveLength(1);
    expect(screen.getByRole('separator')).toBeTruthy();
  });

  it('moves with the arrow keys, skipping disabled buttons', () => {
    render(<Example />);
    const bold = screen.getByRole('button', { name: 'Pogrubienie' });
    bold.focus();
    fireEvent.keyDown(bold, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByText('Lista'));
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByText('Link'));
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(bold);
  });

  it('toggles pressed state and uses the label as tooltip', () => {
    render(<Example />);
    const bold = screen.getByRole('button', { name: 'Pogrubienie' });
    expect(bold.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(bold);
    expect(bold.getAttribute('aria-pressed')).toBe('true');
    expect(bold.getAttribute('title')).toBe('Pogrubienie');
  });

  it('supports a vertical orientation', () => {
    render(
      <Toolbar label="Widok" orientation="vertical">
        <ToolbarButton>A</ToolbarButton>
        <ToolbarButton>B</ToolbarButton>
      </Toolbar>,
    );
    const first = screen.getByText('A');
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByText('B'));
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByText('B'));
  });
});

describe('Tabs', () => {
  const tabs: TabItem[] = [
    { id: 'a', label: 'Poczta', panel: <p>panel poczty</p> },
    { id: 'b', label: 'Kalendarz', panel: <p>panel kalendarza</p>, disabled: true },
    { id: 'c', label: 'Zadania', panel: <p>panel zadań</p> },
  ];

  function Example({ onChange }: { onChange?: (id: string) => void }) {
    const [value, setValue] = useState('a');
    return (
      <Tabs
        label="Moduły"
        tabs={tabs}
        value={value}
        onChange={(id) => {
          onChange?.(id);
          setValue(id);
        }}
      />
    );
  }

  it('shows only the selected panel and links it to its tab', () => {
    render(<Example />);
    const tab = screen.getByRole('tab', { name: 'Poczta' });
    const panel = screen.getByRole('tabpanel');
    expect(panel.textContent).toBe('panel poczty');
    expect(tab.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
    expect(screen.getByRole('tab', { name: 'Zadania' }).tabIndex).toBe(-1);
  });

  it('selects with a click', () => {
    const onChange = vi.fn();
    render(<Example onChange={onChange} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Zadania' }));
    expect(onChange).toHaveBeenCalledWith('c');
    expect(screen.getByRole('tabpanel').textContent).toBe('panel zadań');
  });

  it('selects and focuses with the arrow keys, skipping disabled tabs', () => {
    render(<Example />);
    const first = screen.getByRole('tab', { name: 'Poczta' });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Zadania' }).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Zadania' }));
    fireEvent.keyDown(document.activeElement as Element, { key: 'Home' });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: 'x' });
    expect(first.getAttribute('aria-selected')).toBe('true');
  });

  it('moves with the up and down arrows only when the list is vertical', () => {
    const onChange = vi.fn();
    render(<Tabs label="Sekcje" tabs={tabs} value="a" onChange={onChange} orientation="vertical" />);
    const list = screen.getByRole('tablist', { name: 'Sekcje' });
    expect(list.getAttribute('aria-orientation')).toBe('vertical');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Poczta' }), { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Poczta' }), { key: 'ArrowDown' });
    expect(onChange).toHaveBeenCalledWith('c');
  });

  it('renders no panel when the value matches no tab', () => {
    render(<Tabs label="Moduły" tabs={tabs} value="missing" onChange={() => undefined} />);
    expect(screen.queryByRole('tabpanel')).toBeNull();
    fireEvent.keyDown(screen.getAllByRole('tab')[0] as Element, { key: 'ArrowRight' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
