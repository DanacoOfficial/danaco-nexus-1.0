// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/native-components.test.tsx
// Responsibility:   Implements native-components.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ReactElement, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_NAMES } from '../themes.js';
import { AssistantPanel } from './assistant-panel.js';
import { Badge, CountBadge } from './badge.js';
import { Button } from './button.js';
import { CalendarGrid } from './calendar-grid.js';
import { Chip } from './chip.js';
import { ContactPicker } from './contact-picker.js';
import { Dialog, Sheet } from './dialog.js';
import { Editor } from './editor.js';
import { EmptyState } from './empty-state.js';
import { Input } from './input.js';
import { Logo } from './logo.js';
import { MessageList } from './message-list.js';
import { Reader } from './reader.js';
import { Select } from './select.js';
import { Skeleton, SkeletonList } from './skeleton.js';
import { Tabs } from './tabs.js';
import { TaskList } from './task-list.js';
import { createNativeTheme, ThemeProvider, useTheme } from './theme.js';
import { accessibilityAction, AccessibilityInfo, longPress } from './test-support/react-native-stub.js';
import { fixtureTokens } from './test-support/tokens.js';
import { defaultToastDuration, ToastProvider, useToast } from './toast.js';
import { Toolbar, ToolbarButton, ToolbarSeparator } from './toolbar.js';

vi.mock('react-native', async () => await import('./test-support/react-native-stub.js'));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderThemed(ui: ReactElement, name: (typeof THEME_NAMES)[number] = 'light') {
  return render(<ThemeProvider theme={createNativeTheme(name, fixtureTokens(name))}>{ui}</ThemeProvider>);
}

describe('theme', () => {
  it('resolves every theme into typed roles', () => {
    for (const name of THEME_NAMES) {
      const theme = createNativeTheme(name, fixtureTokens(name));
      expect(theme.color.text).toMatch(/^#[0-9a-f]{6}$/i);
      expect(theme.control.lg).toBe(44);
      expect(theme.dark).toBe(name !== 'light');
    }
  });

  it('names the token that is missing or has the wrong type', () => {
    const tokens = { ...fixtureTokens('light') };
    delete tokens['space.4'];
    expect(() => createNativeTheme('light', tokens)).toThrow('Token space.4 is missing or not a number');
    expect(() => createNativeTheme('light', { ...fixtureTokens('light'), 'theme.bg.canvas': 4 })).toThrow(
      'Token theme.bg.canvas is missing or not a string',
    );
  });

  it('is required by the hook', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Probe() {
      useTheme();
      return null;
    }
    expect(() => render(<Probe />)).toThrow('useTheme must be used inside <ThemeProvider>');
    error.mockRestore();
  });
});

describe('Button', () => {
  it('presses and exposes its title as the name', () => {
    const onPress = vi.fn();
    renderThemed(<Button title="Wyślij" variant="primary" size="lg" onPress={onPress} />);
    fireEvent.click(screen.getByRole('button', { name: 'Wyślij' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is inert and busy while loading, and inert when disabled', () => {
    const onPress = vi.fn();
    const { rerender } = renderThemed(<Button title="Zapisz" loading onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Zapisz' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('progressbar')).toBeTruthy();
    fireEvent.click(button);
    rerender(
      <ThemeProvider theme={createNativeTheme('dark', fixtureTokens('dark'))}>
        <Button
          title="Zapisz"
          variant="danger"
          disabled
          icon={<span>i</span>}
          accessibilityLabel="Zapisz zmiany"
          onPress={onPress}
        />
      </ThemeProvider>,
    );
    expect((screen.getByRole('button', { name: 'Zapisz zmiany' }) as HTMLButtonElement).disabled).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('Input', () => {
  it('reports typed text and shows hint and error', () => {
    const onChangeText = vi.fn();
    renderThemed(<Input label="Temat" value="" onChangeText={onChangeText} hint="Krótko" error="Wymagane" />);
    fireEvent.change(screen.getByLabelText('Temat'), { target: { value: 'Cześć' } });
    expect(onChangeText).toHaveBeenCalledWith('Cześć');
    expect(screen.getByText('Krótko')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Wymagane');
  });

  it('supports multiline, secure and read-only fields without messages', () => {
    const onSubmit = vi.fn();
    renderThemed(
      <Input
        label="Notatka"
        value="x"
        onChangeText={() => undefined}
        multiline
        editable={false}
        onSubmitEditing={onSubmit}
      />,
    );
    fireEvent.keyDown(screen.getByLabelText('Notatka'), { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Select', () => {
  const options = [
    { value: 'a', label: 'Odebrane' },
    { value: 'b', label: 'Spam', disabled: true },
  ];

  it('opens the option list, selects and closes', () => {
    const onChange = vi.fn();
    renderThemed(
      <Select
        label="Folder"
        value={null}
        options={options}
        placeholder="Wybierz"
        closeLabel="Zamknij"
        onChange={onChange}
      />,
    );
    expect(screen.getByText('Wybierz')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Folder' }));
    expect(screen.getByRole('radio', { name: 'Spam' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('radio', { name: 'Odebrane' }));
    expect(onChange).toHaveBeenCalledWith('a');
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('shows the current value and an error', () => {
    renderThemed(
      <Select
        label="Folder"
        value="a"
        options={options}
        error="Wymagane"
        closeLabel="Zamknij"
        onChange={() => undefined}
      />,
    );
    expect(screen.getByText('Odebrane')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Wymagane');
    fireEvent.click(screen.getByRole('button', { name: 'Folder' }));
    expect(screen.getByRole('radio', { name: /Odebrane/ }).getAttribute('aria-checked')).toBe('true');
  });
});

describe('Dialog', () => {
  it('renders nothing while hidden', () => {
    renderThemed(
      <Dialog visible={false} onClose={() => undefined} title="T" closeLabel="Zamknij">
        x
      </Dialog>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows title, description, body and footer and closes three ways', () => {
    const onClose = vi.fn();
    renderThemed(
      <Dialog
        visible
        onClose={onClose}
        title="Usunąć?"
        description="Opis"
        closeLabel="Zamknij"
        footer={<span>stopka</span>}
      >
        <span>treść</span>
      </Dialog>,
    );
    expect(screen.getByText('Usunąć?')).toBeTruthy();
    expect(screen.getByText('Opis')).toBeTruthy();
    expect(screen.getByText('stopka')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Zamknij' })[0] as Element);
    fireEvent.click(screen.getAllByRole('button', { name: 'Zamknij' })[1] as Element);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('has no backdrop button when dismissal is off and Sheet is a bottom dialog', () => {
    renderThemed(
      <Sheet visible dismissOnBackdrop={false} onClose={() => undefined} title="Panel" closeLabel="Zamknij">
        x
      </Sheet>,
    );
    expect(screen.getAllByRole('button', { name: 'Zamknij' })).toHaveLength(1);
  });
});

describe('Toolbar and Tabs', () => {
  it('toolbar buttons expose label, pressed state and disabled state', () => {
    const onPress = vi.fn();
    renderThemed(
      <Toolbar label="Formatowanie">
        <ToolbarButton title="B" label="Pogrubienie" pressed onPress={onPress} />
        <ToolbarSeparator />
        <ToolbarButton title="Lista" disabled onPress={onPress} />
      </Toolbar>,
    );
    expect(screen.getByRole('toolbar', { name: 'Formatowanie' })).toBeTruthy();
    const bold = screen.getByRole('button', { name: 'Pogrubienie' });
    expect(bold.getAttribute('aria-selected')).toBe('true');
    fireEvent.click(bold);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect((screen.getByRole('button', { name: 'Lista' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('tabs select and show only the selected panel', () => {
    const onChange = vi.fn();
    const tabs = [
      { id: 'a', label: 'Poczta', panel: <span>panel poczty</span> },
      { id: 'b', label: 'Kalendarz', panel: <span>panel kalendarza</span>, disabled: true },
      { id: 'c', label: 'Zadania', panel: <span>panel zadań</span> },
    ];
    renderThemed(<Tabs label="Moduły" tabs={tabs} value="a" onChange={onChange} />);
    expect(screen.getByRole('tablist', { name: 'Moduły' })).toBeTruthy();
    expect(screen.getByText('panel poczty')).toBeTruthy();
    expect(screen.queryByText('panel zadań')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Poczta' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'Zadania' }));
    expect(onChange).toHaveBeenCalledWith('c');
    expect((screen.getByRole('tab', { name: 'Kalendarz' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('tabs render no panel for an unknown value', () => {
    renderThemed(
      <Tabs
        label="Moduły"
        tabs={[{ id: 'a', label: 'A', panel: <span>x</span> }]}
        value="?"
        onChange={() => undefined}
      />,
    );
    expect(screen.queryByText('x')).toBeNull();
  });
});

function Trigger({ options }: { options: Parameters<ReturnType<typeof useToast>['show']>[0] }) {
  const toast = useToast();
  return (
    <button
      onClick={() => {
        toast.show(options);
      }}
    >
      pokaż
    </button>
  );
}

describe('Toast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    AccessibilityInfo.announced.length = 0;
  });

  function show(options: Parameters<ReturnType<typeof useToast>['show']>[0], limit?: number) {
    renderThemed(
      <ToastProvider dismissLabel="Zamknij" {...(limit === undefined ? {} : { limit })}>
        <Trigger options={options} />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('pokaż'));
  }

  it('announces the message and closes itself', () => {
    show({ title: 'Zapisano', description: 'Szkic' });
    expect(screen.getByText('Zapisano')).toBeTruthy();
    expect(AccessibilityInfo.announced).toEqual(['Zapisano. Szkic']);
    act(() => {
      vi.advanceTimersByTime(6100);
    });
    expect(screen.queryByText('Zapisano')).toBeNull();
  });

  it('uses an alert role for errors and stays until dismissed with a null duration', () => {
    show({ title: 'Błąd', tone: 'danger', durationMs: null });
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('alert').getAttribute('aria-live')).toBe('assertive');
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Zamknij' }));
    expect(screen.queryByText('Błąd')).toBeNull();
  });

  it('runs the action and closes', () => {
    const onAction = vi.fn();
    show({ title: 'Przeniesiono', action: { label: 'Cofnij', onAction } });
    fireEvent.click(screen.getByText('Cofnij'));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Przeniesiono')).toBeNull();
  });

  it('keeps only the newest toasts and picks durations', () => {
    show({ title: 'Wiadomość', durationMs: null }, 2);
    fireEvent.click(screen.getByText('pokaż'));
    fireEvent.click(screen.getByText('pokaż'));
    expect(screen.getAllByText('Wiadomość')).toHaveLength(2);
    expect(defaultToastDuration({ title: 'a' })).toBe(6000);
    expect(defaultToastDuration({ title: 'a', tone: 'danger' })).toBe(10_000);
    expect(defaultToastDuration({ title: 'a', action: { label: 'x', onAction: () => undefined } })).toBe(
      10_000,
    );
  });

  it('needs a provider', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderThemed(<Trigger options={{ title: 'x' }} />)).toThrow(
      'useToast must be used inside <ToastProvider>',
    );
    error.mockRestore();
  });
});

describe('Badge, Chip, EmptyState, Skeleton and Logo', () => {
  it('badges show text and counts', () => {
    renderThemed(
      <>
        <Badge tone="danger">Odrzucono</Badge>
        <Badge>Szkic</Badge>
        <CountBadge count={240} label="nieprzeczytanych" />
        <CountBadge count={0} label="x" />
      </>,
    );
    expect(screen.getByText('Odrzucono')).toBeTruthy();
    expect(screen.getByText('99+')).toBeTruthy();
    expect(screen.getByLabelText('240 nieprzeczytanych')).toBeTruthy();
    expect(screen.queryByLabelText('0 x')).toBeNull();
  });

  it('chips toggle state and remove', () => {
    const onPress = vi.fn();
    const onRemove = vi.fn();
    renderThemed(
      <Chip title="Faktury" selected onPress={onPress} removeLabel="Usuń Faktury" onRemove={onRemove} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Faktury' }));
    fireEvent.click(screen.getByRole('button', { name: 'Usuń Faktury' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('chips without a remove handler have one button', () => {
    renderThemed(<Chip title="Szukaj" removeLabel="Usuń" />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('empty state reads as one element and renders the optional parts', () => {
    renderThemed(
      <EmptyState
        title="Pusto"
        description="Wróć później."
        icon={<span>i</span>}
        action={<span>akcja</span>}
      />,
    );
    expect(screen.getByLabelText('Pusto. Wróć później.')).toBeTruthy();
    expect(screen.getByText('akcja')).toBeTruthy();
  });

  it('empty state works with only a title', () => {
    renderThemed(<EmptyState title="Pusto" />);
    expect(screen.getByLabelText('Pusto')).toBeTruthy();
  });

  it('skeletons are placeholders and the list announces loading once', () => {
    renderThemed(
      <>
        <Skeleton shape="block" width={120} height={40} />
        <SkeletonList label="Wczytywanie" rows={3} />
      </>,
    );
    expect(screen.getByLabelText('Wczytywanie').getAttribute('aria-busy')).toBe('true');
  });

  it('logo picks the dark image on dark themes and can hide its name', () => {
    const mark = { name: 'Nexus Mail', aspectRatio: 5, light: { uri: 'jasny' }, dark: { uri: 'ciemny' } };
    const { unmount } = renderThemed(<Logo mark={mark} />);
    expect(screen.getByAltText('Nexus Mail').getAttribute('data-source')).toBe('jasny');
    unmount();
    renderThemed(<Logo mark={mark} label="" />, 'midnight');
    expect(document.querySelector('img')?.getAttribute('data-source')).toBe('ciemny');
    expect(document.querySelector('img')?.getAttribute('alt')).toBe('');
  });
});

describe('Reader and Editor', () => {
  const labels = { noSubject: '(bez tematu)', to: 'Do', attachments: 'Załączniki' };
  const from = { name: 'Anna Kowalska', email: 'anna@firma.pl' };
  const recipients = [{ name: null, email: 'jan@firma.pl' }];

  it('reader shows subject, people, actions, notice, body and attachments', () => {
    const onOpenAttachment = vi.fn();
    renderThemed(
      <Reader
        subject="Harmonogram"
        from={from}
        recipients={recipients}
        dateLabel="11 października"
        labels={labels}
        actions={<span>akcje</span>}
        notice={<span>uwaga</span>}
        attachments={[{ id: 'a1', name: 'plan.pdf', sizeLabel: '1 MB' }]}
        onOpenAttachment={onOpenAttachment}
      >
        <span>treść</span>
      </Reader>,
    );
    expect(screen.getByText('Harmonogram')).toBeTruthy();
    expect(screen.getByLabelText('Anna Kowalska, Do: jan@firma.pl, 11 października')).toBeTruthy();
    expect(screen.getByText('akcje')).toBeTruthy();
    expect(screen.getByText('uwaga')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'plan.pdf, 1 MB' }));
    expect(onOpenAttachment).toHaveBeenCalledWith('a1');
  });

  it('reader falls back to the placeholder subject and tolerates missing handlers', () => {
    renderThemed(
      <Reader
        subject={null}
        from={from}
        recipients={recipients}
        dateLabel="x"
        labels={labels}
        attachments={[{ id: 'a1', name: 'plan.pdf', sizeLabel: '1 MB' }]}
      >
        <span>treść</span>
      </Reader>,
    );
    expect(screen.getByText('(bez tematu)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'plan.pdf, 1 MB' }));
    expect(screen.queryByText('uwaga')).toBeNull();
  });

  it('editor lays out fields, toolbar, surface, footer and status', () => {
    renderThemed(
      <Editor
        label="Nowa wiadomość"
        fields={<span>pola</span>}
        toolbar={<span>pasek</span>}
        footer={<span>wyślij</span>}
        status="Zapisano szkic"
      >
        <span>treść</span>
      </Editor>,
    );
    for (const text of ['pola', 'pasek', 'treść', 'wyślij', 'Zapisano szkic'])
      expect(screen.getByText(text)).toBeTruthy();
  });

  it('editor works without a toolbar or status', () => {
    renderThemed(
      <Editor label="E" fields={null} footer={null}>
        x
      </Editor>,
    );
    expect(screen.getByText('x')).toBeTruthy();
  });
});

describe('CalendarGrid', () => {
  const today = new Date(2026, 9, 11);
  const events = [
    { id: 'e1', title: 'Spotkanie', start: new Date(2026, 9, 12, 9), end: new Date(2026, 9, 12, 10) },
    { id: 'e2', title: 'Lunch', start: new Date(2026, 9, 12, 12), end: new Date(2026, 9, 12, 13) },
  ];
  const labels = { grid: 'Październik 2026', events: (count: number) => `${count} wydarzenia` };

  it('labels days with their events, marks the selection and reports presses', () => {
    const onSelectDate = vi.fn();
    renderThemed(
      <CalendarGrid
        date={today}
        selected={today}
        today={today}
        events={events}
        locale="pl-PL"
        labels={labels}
        onSelectDate={onSelectDate}
      />,
    );
    const busy = screen.getByRole('button', { name: /12 października 2026, 2 wydarzenia/ });
    fireEvent.click(busy);
    expect(onSelectDate.mock.calls[0]?.[0]).toBeInstanceOf(Date);
    expect(screen.getByRole('button', { name: /11 października 2026/ }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getAllByRole('button')).toHaveLength(35);
  });

  it('shows a week in week mode', () => {
    renderThemed(
      <CalendarGrid
        date={today}
        selected={today}
        today={today}
        mode="week"
        events={[]}
        locale="pl-PL"
        labels={labels}
        onSelectDate={() => undefined}
        weekStartsOn={0}
      />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(7);
  });
});

describe('TaskList', () => {
  const labels = { list: 'Zadania', empty: 'Brak zadań', overdue: 'Po terminie', highPriority: 'Pilne' };
  const tasks = [
    {
      id: 't1',
      title: 'Odpowiedzieć',
      done: false,
      priority: 'high' as const,
      dueLabel: 'dziś',
      note: 'Pilna sprawa',
    },
    { id: 't2', title: 'Faktura', done: false, overdue: true, dueLabel: '8 paź' },
    { id: 't3', title: 'Zamówienie', done: true, overdue: true, dueLabel: '5 paź' },
  ];

  it('toggles tasks as checkboxes and marks only open overdue ones', () => {
    const onToggle = vi.fn();
    renderThemed(<TaskList tasks={tasks} labels={labels} onToggle={onToggle} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Odpowiedzieć' }));
    expect(onToggle).toHaveBeenCalledWith('t1', true);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Zamówienie' }));
    expect(onToggle).toHaveBeenCalledWith('t3', false);
    expect(screen.getByText('Po terminie: 8 paź')).toBeTruthy();
    expect(screen.getByText('5 paź')).toBeTruthy();
    expect(screen.getByText('Pilne')).toBeTruthy();
    expect(screen.getByText('Pilna sprawa')).toBeTruthy();
  });

  it('opens details when a handler is given and shows the empty message', () => {
    const onOpen = vi.fn();
    const { unmount } = renderThemed(
      <TaskList tasks={tasks} labels={labels} onToggle={() => undefined} onOpen={onOpen} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Faktura' }));
    expect(onOpen).toHaveBeenCalledWith('t2');
    unmount();
    renderThemed(<TaskList tasks={[]} labels={labels} onToggle={() => undefined} />);
    expect(screen.getByText('Brak zadań')).toBeTruthy();
  });
});

describe('MessageList', () => {
  const labels = {
    list: 'Wiadomości',
    noSubject: '(bez tematu)',
    unread: 'Nieprzeczytana',
    flagged: 'Oznaczona',
    attachment: 'Z załącznikiem',
    empty: 'Skrzynka jest pusta',
  };
  const messages = [
    {
      id: 'm1',
      sender: 'Anna Kowalska',
      subject: 'Faktura marzec',
      preview: 'W załączniku',
      dateLabel: '14:32',
      unread: true,
      flagged: true,
      hasAttachment: true,
      threadSize: 3,
    },
    {
      id: 'm2',
      sender: 'Jan Nowak',
      subject: null,
      preview: 'Cześć',
      dateLabel: 'wczoraj',
      unread: false,
      flagged: false,
      hasAttachment: false,
    },
  ];

  it('names the state of each message and opens it', () => {
    const onOpen = vi.fn();
    renderThemed(<MessageList messages={messages} labels={labels} onOpen={onOpen} />);
    const first = screen.getByRole('button', {
      name: 'Nieprzeczytana, Anna Kowalska, Faktura marzec, 14:32, Oznaczona, Z załącznikiem',
    });
    fireEvent.click(first);
    expect(onOpen).toHaveBeenCalledWith('m1');
    expect(screen.getByRole('button', { name: 'Jan Nowak, (bez tematu), wczoraj' })).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });

  it('shows the empty message', () => {
    renderThemed(<MessageList messages={[]} labels={labels} onOpen={() => undefined} />);
    expect(screen.getByText('Skrzynka jest pusta')).toBeTruthy();
  });

  describe('selection and row actions', () => {
    const archive = { id: 'archive', label: 'Archiwizuj' };
    const remove = { id: 'delete', label: 'Usuń', tone: 'danger' as const };
    const selectionLabels = {
      count: (count: number) => `Zaznaczono: ${count}`,
      clear: 'Wyczyść zaznaczenie',
      select: 'Zaznacz',
      deselect: 'Odznacz',
    };
    const first = 'Nieprzeczytana, Anna Kowalska, Faktura marzec, 14:32, Oznaczona, Z załącznikiem';
    const second = 'Jan Nowak, (bez tematu), wczoraj';

    /** The list with the selection kept by the test, as the application does. */
    function Harness({
      onAction,
      onOpen,
    }: {
      onAction: (id: string, ids: readonly string[]) => void;
      onOpen: (id: string) => void;
    }) {
      const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
      return (
        <MessageList
          messages={messages}
          labels={labels}
          onOpen={onOpen}
          rowActions={{
            start: archive,
            end: remove,
            onAction: (action, id) => {
              onAction(action, [id]);
            },
          }}
          selection={{
            selectedIds,
            onToggle: (id) => {
              setSelectedIds((current) => {
                const next = new Set(current);
                if (!next.delete(id)) next.add(id);
                return next;
              });
            },
            onClear: () => {
              setSelectedIds(new Set());
            },
            actions: [archive, remove],
            onAction,
            labels: selectionLabels,
          }}
        />
      );
    }

    it('selects several messages by a long press, then a press toggles instead of opening', () => {
      const onOpen = vi.fn();
      renderThemed(<Harness onAction={() => undefined} onOpen={onOpen} />);
      expect(screen.queryByText('Zaznaczono: 1')).toBeNull();
      act(() => {
        longPress(screen.getByRole('button', { name: first }));
      });
      expect(screen.getByText('Zaznaczono: 1')).toBeTruthy();
      expect(screen.getByRole('button', { name: first }).getAttribute('aria-selected')).toBe('true');
      fireEvent.click(screen.getByRole('button', { name: second }));
      expect(onOpen).not.toHaveBeenCalled();
      expect(screen.getByText('Zaznaczono: 2')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: first }));
      expect(screen.getByText('Zaznaczono: 1')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Wyczyść zaznaczenie' }));
      expect(screen.queryByText(/Zaznaczono/)).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: second }));
      expect(onOpen).toHaveBeenCalledWith('m2');
    });

    it('runs a bar action on the selected messages without any gesture', () => {
      const onAction = vi.fn();
      renderThemed(<Harness onAction={onAction} onOpen={() => undefined} />);
      act(() => {
        longPress(screen.getByRole('button', { name: first }));
      });
      fireEvent.click(screen.getByRole('button', { name: second }));
      fireEvent.click(screen.getByRole('button', { name: 'Archiwizuj' }));
      expect(onAction).toHaveBeenCalledWith('archive', ['m1', 'm2']);
    });

    it('offers swipe actions and selecting as accessibility actions of a row', () => {
      const onAction = vi.fn();
      renderThemed(<Harness onAction={onAction} onOpen={() => undefined} />);
      const row = screen.getByRole('button', { name: first });
      expect(row.getAttribute('data-actions')).toBe('archive delete select');
      act(() => {
        accessibilityAction(row, 'delete');
      });
      expect(onAction).toHaveBeenCalledWith('delete', ['m1']);
      act(() => {
        accessibilityAction(row, 'select');
      });
      expect(screen.getByText('Zaznaczono: 1')).toBeTruthy();
      expect(screen.getByRole('button', { name: first }).getAttribute('data-actions')).toBe(
        'archive delete deselect',
      );
    });

    it('behaves as before without selection and row actions', () => {
      renderThemed(<MessageList messages={messages} labels={labels} onOpen={() => undefined} />);
      expect(screen.getByRole('button', { name: second }).getAttribute('data-actions')).toBeNull();
      expect(screen.getByRole('button', { name: second }).getAttribute('aria-selected')).toBeNull();
    });
  });
});

describe('ContactPicker', () => {
  const directory = [
    { id: 'c1', name: 'Anna Kowalska', email: 'anna@firma.pl' },
    { id: 'c2', name: null, email: 'biuro@partner.pl' },
  ];
  const labels = {
    field: 'Do',
    remove: (display: string) => `Usuń ${display}`,
    noResults: 'Brak wyników',
    invalid: (value: string) => `Błędny adres: ${value}`,
  };

  function setup(props: Partial<Parameters<typeof ContactPicker>[0]> = {}) {
    const onChange = vi.fn();
    const onQueryChange = vi.fn();
    const view = renderThemed(
      <ContactPicker
        selected={[]}
        suggestions={directory}
        query="an"
        labels={labels}
        onChange={onChange}
        onQueryChange={onQueryChange}
        {...props}
      />,
    );
    return { onChange, onQueryChange, ...view };
  }

  it('lists suggestions and picks one', () => {
    const { onChange, onQueryChange } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Anna Kowalska, anna@firma.pl' }));
    expect(onChange).toHaveBeenCalledWith([directory[0]]);
    expect(onQueryChange).toHaveBeenCalledWith('');
  });

  it('hides taken contacts and shows the empty message', () => {
    setup({
      selected: [directory[0] as (typeof directory)[number]],
      suggestions: [directory[0] as (typeof directory)[number]],
    });
    expect(screen.getByText('Brak wyników')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Usuń Anna Kowalska' })).toBeTruthy();
  });

  it('commits a typed address on submit and rejects text that is not an address', () => {
    const first = setup({ query: 'ktos@x.pl' });
    fireEvent.keyDown(screen.getByLabelText('Do'), { key: 'Enter' });
    expect(first.onChange).toHaveBeenCalledWith([{ id: 'ktos@x.pl', name: null, email: 'ktos@x.pl' }]);
    first.unmount();
    setup({ query: 'to nie adres' });
    fireEvent.keyDown(screen.getByLabelText('Do'), { key: 'Enter' });
    expect(screen.getByRole('alert').textContent).toBe('Błędny adres: to nie adres');
  });

  it('commits on a trailing comma and ignores an empty field', () => {
    const { onChange } = setup({ query: '' });
    fireEvent.keyDown(screen.getByLabelText('Do'), { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Do'), { target: { value: 'ktos@x.pl,' } });
    expect(onChange).toHaveBeenCalledWith([{ id: 'ktos@x.pl', name: null, email: 'ktos@x.pl' }]);
  });

  it('does not add a duplicate address and refuses free-form entry when off', () => {
    const duplicate = setup({
      query: 'ANNA@firma.pl',
      selected: [directory[0] as (typeof directory)[number]],
    });
    fireEvent.keyDown(screen.getByLabelText('Do'), { key: 'Enter' });
    expect(duplicate.onChange).not.toHaveBeenCalled();
    duplicate.unmount();
    setup({ query: 'ktos@x.pl', allowFreeform: false });
    fireEvent.keyDown(screen.getByLabelText('Do'), { key: 'Enter' });
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('removes a chip and clears the error on typing', () => {
    const { onChange } = setup({ query: '', selected: directory });
    fireEvent.click(screen.getByRole('button', { name: 'Usuń Anna Kowalska' }));
    expect(onChange).toHaveBeenCalledWith([directory[1]]);
    fireEvent.change(screen.getByLabelText('Do'), { target: { value: 'x' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('AssistantPanel', () => {
  const labels = {
    title: 'Nexus',
    composer: 'Wiadomość',
    placeholder: 'Zapytaj',
    send: 'Wyślij',
    stop: 'Zatrzymaj',
    empty: 'Zapytaj o wiadomość.',
    you: 'Ty',
    assistant: 'Nexus',
    retry: 'Spróbuj ponownie',
  };
  const messages = [
    { id: '1', role: 'user' as const, text: 'Streść wątek' },
    { id: '2', role: 'assistant' as const, text: 'Anna prosi o uwagi', streaming: true },
  ];

  it('shows the empty text and suggestions, and sends a suggestion', () => {
    const onSend = vi.fn();
    renderThemed(
      <AssistantPanel messages={[]} suggestions={['Streść wątek']} labels={labels} onSend={onSend} />,
    );
    expect(screen.getByText('Zapytaj o wiadomość.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Streść wątek' }));
    expect(onSend).toHaveBeenCalledWith('Streść wątek');
  });

  it('describes each message by speaker and marks the streaming one', () => {
    renderThemed(
      <AssistantPanel messages={messages} labels={labels} suggestions={['x']} onSend={() => undefined} />,
    );
    expect(screen.getByLabelText('Ty: Streść wątek')).toBeTruthy();
    expect(screen.getByLabelText('Nexus: Anna prosi o uwagi')).toBeTruthy();
    expect(screen.getByText('Anna prosi o uwagi…')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'x' })).toBeNull();
  });

  it('sends the trimmed draft, stays disabled while empty, and stops while busy', () => {
    const onSend = vi.fn();
    const onStop = vi.fn();
    const { rerender } = renderThemed(<AssistantPanel messages={[]} labels={labels} onSend={onSend} />);
    const send = screen.getByRole('button', { name: 'Wyślij' }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Wiadomość'), { target: { value: '  Co z terminem?  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Wyślij' }));
    expect(onSend).toHaveBeenCalledWith('Co z terminem?');
    rerender(
      <ThemeProvider theme={createNativeTheme('light', fixtureTokens('light'))}>
        <AssistantPanel messages={messages} labels={labels} busy onStop={onStop} onSend={onSend} />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Zatrzymaj' }));
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('shows a failed request with retry only when a handler is given', () => {
    const onRetry = vi.fn();
    const { unmount } = renderThemed(
      <AssistantPanel
        messages={messages}
        labels={labels}
        error="Nie udało się."
        onRetry={onRetry}
        onSend={() => undefined}
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain('Nie udało się.');
    fireEvent.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    unmount();
    renderThemed(
      <AssistantPanel messages={messages} labels={labels} error="Błąd" onSend={() => undefined} />,
    );
    expect(screen.queryByRole('button', { name: 'Spróbuj ponownie' })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
