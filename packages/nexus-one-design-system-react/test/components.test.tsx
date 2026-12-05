// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-react/test/components.test.tsx
// Responsibility:   Implements components.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Dialog,
  EmptyState,
  IconButton,
  Menu,
  Progress,
  Select,
  Spinner,
  Switch,
  Tabs,
  TextField,
  Toast,
  Tooltip,
  TOOLTIP_SHOW_DELAY_MS,
} from '../src/index';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Button', () => {
  it('renders variant/size and calls onClick', () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" size="lg" className="extra" onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.className).toBe('nx-button extra');
    expect(button.dataset.variant).toBe('primary');
    expect(button.dataset.size).toBe('lg');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalled();
  });

  it('blocks clicks while loading and shows a spinner', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.dataset.variant).toBe('secondary');
    expect(button.querySelector('.nx-spinner')).not.toBeNull();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('works without handlers and submits forms natively', () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit">Go</Button>
      </form>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(onSubmit).toHaveBeenCalled();
  });
});

describe('IconButton', () => {
  it('uses the label as name and exposes pressed state', () => {
    render(
      <IconButton label="Pin sidebar" pressed>
        <svg />
      </IconButton>,
    );
    const button = screen.getByRole('button', { name: 'Pin sidebar' });
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.dataset.variant).toBe('ghost');
  });
});

describe('TextField', () => {
  function Controlled({ error }: { error?: string }) {
    const [value, setValue] = useState('');
    return (
      <TextField
        label="E-mail"
        hint="Work address"
        required
        value={value}
        onValueChange={setValue}
        {...(error ? { error } : {})}
      />
    );
  }

  it('links label and hint, shows errors and reports values', () => {
    const { rerender } = render(<Controlled />);
    const input = screen.getByLabelText(/E-mail/) as HTMLInputElement;
    expect(input.getAttribute('aria-describedby')).toBe(`${input.id}-hint`);
    fireEvent.change(input, { target: { value: 'ada@example.com' } });
    expect(input.value).toBe('ada@example.com');
    rerender(<Controlled error="Invalid" />);
    expect(screen.getByRole('alert').textContent).toBe('Invalid');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(`${input.id}-error`);
  });

  it('renders a textarea, honours a given id and works uncontrolled', () => {
    render(<TextField label="Notes" id="notes" multiline />);
    const area = screen.getByLabelText('Notes');
    expect(area.tagName).toBe('TEXTAREA');
    expect(area.id).toBe('notes');
    expect(area.getAttribute('aria-describedby')).toBeNull();
    fireEvent.change(area, { target: { value: 'x' } });
  });
});

describe('Select', () => {
  it('renders options and reports changes', () => {
    const onValueChange = vi.fn();
    render(
      <Select
        label="Theme"
        value="dark"
        hint="Applies everywhere"
        options={[
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
        onValueChange={onValueChange}
      />,
    );
    const select = screen.getByLabelText('Theme') as HTMLSelectElement;
    expect(select.value).toBe('dark');
    fireEvent.change(select, { target: { value: 'light' } });
    expect(onValueChange).toHaveBeenCalledWith('light');
  });

  it('shows an error and works without a handler', () => {
    render(
      <Select
        label="Region"
        value="eu"
        error="Required"
        options={[{ value: 'eu', label: 'EU' }]}
      />,
    );
    const select = screen.getByLabelText('Region');
    expect(select.getAttribute('aria-invalid')).toBe('true');
    fireEvent.change(select, { target: { value: 'eu' } });
  });
});

describe('Checkbox and Switch', () => {
  it('report checked changes', () => {
    const onCheckbox = vi.fn();
    const onSwitch = vi.fn();
    render(
      <>
        <Checkbox checked={false} onCheckedChange={onCheckbox} indeterminate>
          All
        </Checkbox>
        <Switch checked onCheckedChange={onSwitch}>
          Sync
        </Switch>
      </>,
    );
    const checkbox = screen.getByRole('checkbox', { name: 'All' }) as HTMLInputElement;
    expect(checkbox.indeterminate).toBe(true);
    fireEvent.click(checkbox);
    expect(onCheckbox).toHaveBeenCalledWith(true);
    const sw = screen.getByRole('switch', { name: 'Sync' });
    expect(sw.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(sw);
    expect(onSwitch).toHaveBeenCalledWith(false);
  });

  it('render disabled without handlers', () => {
    render(
      <>
        <Checkbox checked disabled>
          A
        </Checkbox>
        <Switch checked={false} disabled>
          B
        </Switch>
      </>,
    );
    expect((screen.getByRole('checkbox') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole('switch') as HTMLInputElement).disabled).toBe(true);
  });
});

describe('Dialog', () => {
  it('opens modally, closes via button and Escape', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Dialog open={false} heading="Delete" onClose={onClose} footer={<Button>OK</Button>}>
        Sure?
      </Dialog>,
    );
    const dialog = document.querySelector('dialog')!;
    expect(dialog.open).toBe(false);
    rerender(
      <Dialog open heading="Delete" onClose={onClose} closeLabel="Zamknij">
        Sure?
      </Dialog>,
    );
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute('aria-labelledby')).toBe(dialog.querySelector('h2')!.id);
    fireEvent.click(screen.getByRole('button', { name: 'Zamknij' }));
    expect(onClose).toHaveBeenCalledWith('dismiss');
    const cancel = new Event('cancel', { cancelable: true });
    act(() => {
      dialog.dispatchEvent(cancel);
    });
    expect(onClose).toHaveBeenCalledWith('cancel');
    rerender(
      <Dialog open={false} heading="Delete" onClose={onClose}>
        Sure?
      </Dialog>,
    );
    expect(dialog.open).toBe(false);
  });
});

describe('Menu', () => {
  const items = [
    { id: 'open', label: 'Open' },
    { id: 'rename', label: 'Rename', disabled: true },
    { id: 'delete', label: 'Delete', tone: 'danger' as const, separatorBefore: true },
  ];

  it('renders nothing when closed', () => {
    render(<Menu open={false} label="File" items={items} onSelect={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('focuses items with the keyboard and selects enabled items', () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    render(<Menu open label="File" items={items} onSelect={onSelect} onClose={onClose} />);
    const menu = screen.getByRole('menu', { name: 'File' });
    expect(document.activeElement?.textContent).toBe('Open');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toBe('Rename');
    fireEvent.keyDown(menu, { key: 'End' });
    expect(document.activeElement?.textContent).toBe('Delete');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toBe('Open');
    fireEvent.keyDown(menu, { key: 'x' });
    expect(screen.getByRole('separator')).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(onSelect).toHaveBeenCalledWith('delete');
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('starts from the first item when focus is outside', () => {
    render(<Menu open label="File" items={items} onSelect={vi.fn()} onClose={vi.fn()} />);
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    expect(document.activeElement?.textContent).toBe('Delete');
  });
});

describe('Tabs', () => {
  function Harness() {
    const [selected, setSelected] = useState('general');
    return (
      <Tabs
        label="Sections"
        selected={selected}
        onChange={setSelected}
        panelIdPrefix="section-"
        tabs={[
          { id: 'general', label: 'General' },
          { id: 'privacy', label: 'Privacy' },
        ]}
      />
    );
  }

  it('changes selection with click and arrows and positions the indicator', () => {
    render(<Harness />);
    const [general, privacy] = screen.getAllByRole('tab');
    expect(general!.getAttribute('aria-controls')).toBe('section-general');
    fireEvent.click(privacy!);
    expect(privacy!.getAttribute('aria-selected')).toBe('true');
    fireEvent.click(privacy!);
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowRight' });
    expect(general!.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(general);
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'q' });
    const indicator = document.querySelector<HTMLElement>('.nx-tabs__indicator')!;
    expect(indicator.style.getPropertyValue('--nx-tab-width')).not.toBe('');
  });

  it('tolerates an unknown selection', () => {
    const onChange = vi.fn();
    render(
      <Tabs label="x" selected="missing" onChange={onChange} tabs={[{ id: 'a', label: 'A' }]} />,
    );
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'Home' });
    expect(onChange).toHaveBeenCalledWith('a');
  });
});

describe('Tooltip', () => {
  it('describes the child and shows after the delay', () => {
    vi.useFakeTimers();
    render(
      <Tooltip text="Reload">
        <button type="button">R</button>
      </Tooltip>,
    );
    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-description')).toBe('Reload');
    fireEvent.pointerEnter(button.parentElement!);
    act(() => {
      vi.advanceTimersByTime(TOOLTIP_SHOW_DELAY_MS);
    });
    expect(screen.getByRole('tooltip').textContent).toBe('Reload');
    fireEvent.keyDown(button, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.keyDown(button, { key: 'Enter' });
    fireEvent.focus(button);
    fireEvent.blur(button);
    fireEvent.pointerLeave(button.parentElement!);
    act(() => {
      vi.advanceTimersByTime(TOOLTIP_SHOW_DELAY_MS);
    });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});

describe('Toast', () => {
  it('auto-dismisses after the duration', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<Toast tone="danger" message="Upload failed" duration={1000} onDismiss={onDismiss} />);
    expect(screen.getByRole('alert').textContent).toContain('Upload failed');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('stays with duration 0 until dismissed', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(
      <Toast
        message="Saved"
        duration={0}
        dismissLabel="Zamknij"
        action={<Button>Undo</Button>}
        onDismiss={onDismiss}
      />,
    );
    act(() => {
      vi.advanceTimersByTime(60000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zamknij' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('uses defaults', () => {
    render(<Toast message="Hi" onDismiss={vi.fn()} />);
    expect(document.querySelector<HTMLElement>('.nx-toast')!.dataset.tone).toBe('info');
  });
});

describe('display components', () => {
  it('Card, Badge and EmptyState', () => {
    render(
      <>
        <Card heading="Storage" interactive>
          Body
        </Card>
        <Card>Plain</Card>
        <Badge tone="success">Active</Badge>
        <Badge>Neutral</Badge>
        <EmptyState heading="No downloads" description="Files appear here" icon={<svg />}>
          <Button>Browse</Button>
        </EmptyState>
        <EmptyState heading="Empty" />
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Storage' })).toBeTruthy();
    expect(document.querySelectorAll('[data-interactive]')).toHaveLength(1);
    expect(screen.getByText('Active').dataset.tone).toBe('success');
    expect(screen.getByText('Neutral').dataset.tone).toBe('neutral');
    expect(screen.getByText('Files appear here')).toBeTruthy();
    expect(document.querySelectorAll('.nx-empty-state__description')).toHaveLength(1);
  });

  it('Avatar falls back to initials when the image fails', () => {
    render(<Avatar name="Ada Lovelace" src="/missing.png" size="lg" />);
    const avatar = screen.getByRole('img', { name: 'Ada Lovelace' });
    fireEvent.error(avatar.querySelector('img')!);
    expect(avatar.textContent).toBe('AL');
    cleanup();
    render(<Avatar name="Grace" />);
    expect(screen.getByRole('img').textContent).toBe('G');
  });

  it('Alert picks role by tone', () => {
    render(
      <>
        <Alert tone="danger" heading="Failed">
          x
        </Alert>
        <Alert heading="Info" />
        <Alert tone="success" heading="Ok" />
        <Alert tone="warning" heading="Careful" />
      </>,
    );
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getAllByRole('status')).toHaveLength(3);
  });

  it('Spinner and Progress expose progressbar semantics', () => {
    render(
      <>
        <Spinner label="Syncing" size="lg" />
        <Spinner />
        <Progress label="Upload" value={30} max={60} />
        <Progress label="Waiting" indeterminate />
      </>,
    );
    expect(screen.getByRole('progressbar', { name: 'Syncing' })).toBeTruthy();
    const upload = screen.getByRole('progressbar', { name: 'Upload' });
    expect(upload.getAttribute('aria-valuenow')).toBe('30');
    expect(upload.style.getPropertyValue('--nx-progress')).toBe('0.5');
    const waiting = screen.getByRole('progressbar', { name: 'Waiting' });
    expect(waiting.hasAttribute('aria-valuenow')).toBe(false);
    expect(waiting.hasAttribute('data-indeterminate')).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
