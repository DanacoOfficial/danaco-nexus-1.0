// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/assistant-contacts.test.tsx
// Responsibility:   Implements assistant-contacts.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AssistantPanel, type AssistantMessage, type AssistantPanelLabels } from './assistant-panel.js';
import { type Contact, ContactPicker, isEmailAddress } from './contact-picker.js';

afterEach(cleanup);

beforeAll(() => {
  Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
});

const directory: Contact[] = [
  { id: 'c1', name: 'Anna Kowalska', email: 'anna@firma.pl' },
  { id: 'c2', name: 'Andrzej Nowak', email: 'andrzej@firma.pl' },
  { id: 'c3', name: null, email: 'biuro@partner.pl' },
];

const contactLabels = {
  field: 'Do',
  remove: (display: string) => `Usuń ${display}`,
  noResults: 'Brak wyników',
  resultCount: (count: number) => `Podpowiedzi: ${count}`,
  invalid: (value: string) => `Błędny adres: ${value}`,
};

function Picker({
  initial = [],
  freeform = true,
  onChange,
}: {
  initial?: Contact[];
  freeform?: boolean;
  onChange?: (selected: readonly Contact[]) => void;
}) {
  const [selected, setSelected] = useState<readonly Contact[]>(initial);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const suggestions = needle
    ? directory.filter((contact) => `${contact.name ?? ''} ${contact.email}`.toLowerCase().includes(needle))
    : [];
  return (
    <ContactPicker
      selected={selected}
      suggestions={suggestions}
      query={query}
      labels={contactLabels}
      allowFreeform={freeform}
      onQueryChange={setQuery}
      onChange={(next) => {
        onChange?.(next);
        setSelected(next);
      }}
    />
  );
}

function type(value: string) {
  fireEvent.change(screen.getByRole('combobox'), { target: { value } });
}

describe('isEmailAddress', () => {
  it('accepts plain addresses and rejects the rest', () => {
    expect(isEmailAddress(' anna@firma.pl ')).toBe(true);
    expect(isEmailAddress('anna@firma')).toBe(false);
    expect(isEmailAddress('anna firma@x.pl')).toBe(false);
    expect(isEmailAddress('')).toBe(false);
  });
});

describe('ContactPicker', () => {
  it('follows the combobox pattern and announces the number of suggestions', () => {
    render(<Picker />);
    const input = screen.getByRole('combobox', { name: 'Do' });
    expect(input.getAttribute('aria-expanded')).toBe('false');
    type('an');
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(screen.getByRole('status').textContent).toBe('Podpowiedzi: 2');
    expect(input.getAttribute('aria-controls')).toBe(screen.getByRole('listbox').id);
  });

  it('moves through suggestions with the arrow keys and picks with Enter', () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    const input = screen.getByRole('combobox');
    type('an');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[0]?.id);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith([directory[0]]);
    expect(screen.getByRole('button', { name: 'Usuń Anna Kowalska' })).toBeTruthy();
    expect((input as HTMLInputElement).value).toBe('');
  });

  it('picks a suggestion with the mouse without losing focus', () => {
    render(<Picker />);
    type('biuro');
    fireEvent.mouseDown(screen.getByRole('option', { name: /biuro@partner.pl/ }));
    expect(screen.getByRole('button', { name: 'Usuń biuro@partner.pl' })).toBeTruthy();
  });

  it('hides taken contacts from the suggestions', () => {
    render(<Picker initial={[directory[0] as Contact]} />);
    type('an');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByText('Andrzej Nowak')).toBeTruthy();
  });

  it('commits a typed address with Enter, comma or semicolon', () => {
    render(<Picker />);
    const input = screen.getByRole('combobox');
    type('ktos@x.pl');
    fireEvent.keyDown(input, { key: ',' });
    expect(screen.getByRole('button', { name: 'Usuń ktos@x.pl' })).toBeTruthy();
    type('inny@x.pl');
    fireEvent.keyDown(input, { key: ';' });
    type('trzeci@x.pl');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getAllByRole('button', { name: /^Usuń/ })).toHaveLength(3);
  });

  it('does not add the same address twice', () => {
    render(<Picker initial={[{ id: 'k', name: null, email: 'ktos@x.pl' }]} />);
    type('KTOS@x.pl');
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    expect(screen.getAllByRole('button', { name: /^Usuń/ })).toHaveLength(1);
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('');
  });

  it('reports text that is not an address and clears the error on typing', () => {
    render(<Picker />);
    const input = screen.getByRole('combobox');
    type('to nie adres');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText('Błędny adres: to nie adres')).toBeTruthy();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    type('to');
    expect(input.hasAttribute('aria-invalid')).toBe(false);
  });

  it('rejects unknown addresses when free-form entry is off', () => {
    render(<Picker freeform={false} />);
    type('ktos@x.pl');
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    expect(screen.getByText('Błędny adres: ktos@x.pl')).toBeTruthy();
  });

  it('removes with the chip button and with Backspace on an empty field', () => {
    render(<Picker initial={directory.slice(0, 2)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Usuń Anna Kowalska' }));
    expect(screen.queryByRole('button', { name: 'Usuń Anna Kowalska' })).toBeNull();
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Backspace' });
    expect(screen.queryByRole('button', { name: /^Usuń/ })).toBeNull();
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Backspace' });
  });

  it('closes the list with Escape only while it is open and shows the empty message', () => {
    render(<Picker />);
    const input = screen.getByRole('combobox');
    fireEvent.keyDown(input, { key: 'Escape' });
    type('zzz');
    expect(screen.getByText('Brak wyników')).toBeTruthy();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.getAttribute('aria-expanded')).toBe('false');
    fireEvent.blur(input);
    fireEvent.keyDown(input, { key: 'a' });
  });
});

const labels: AssistantPanelLabels = {
  title: 'Nexus',
  log: 'Rozmowa',
  composer: 'Wiadomość',
  placeholder: 'Zapytaj',
  send: 'Wyślij',
  stop: 'Zatrzymaj',
  empty: 'Zapytaj o wiadomość.',
  suggestions: 'Propozycje',
  you: 'Ty',
  assistant: 'Nexus',
  retry: 'Spróbuj ponownie',
};

const messages: AssistantMessage[] = [
  { id: '1', role: 'user', text: 'Streść wątek' },
  { id: '2', role: 'assistant', text: 'Anna prosi o uwagi.', streaming: true },
];

describe('AssistantPanel', () => {
  it('is a named complementary region with a live log', () => {
    render(<AssistantPanel messages={messages} labels={labels} onSend={() => undefined} busy />);
    expect(screen.getByRole('complementary', { name: 'Nexus' })).toBeTruthy();
    const log = screen.getByRole('log', { name: 'Rozmowa' });
    expect(log.getAttribute('aria-live')).toBe('polite');
    expect(log.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText(/Ty:/)).toBeTruthy();
    expect(screen.getByText('Anna prosi o uwagi.')).toBeTruthy();
  });

  it('shows the empty text and suggestions only before the first message', () => {
    const onSend = vi.fn();
    const { rerender } = render(
      <AssistantPanel messages={[]} labels={labels} suggestions={['Streść wątek']} onSend={onSend} />,
    );
    expect(screen.getByText('Zapytaj o wiadomość.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Streść wątek' }));
    expect(onSend).toHaveBeenCalledWith('Streść wątek');
    rerender(
      <AssistantPanel messages={messages} labels={labels} suggestions={['Streść wątek']} onSend={onSend} />,
    );
    expect(screen.queryByRole('group', { name: 'Propozycje' })).toBeNull();
  });

  it('sends the draft with the button and with Enter but not with Shift+Enter', () => {
    const onSend = vi.fn();
    render(<AssistantPanel messages={[]} labels={labels} onSend={onSend} />);
    const field = screen.getByRole('textbox', { name: 'Wiadomość' }) as HTMLTextAreaElement;
    const send = screen.getByRole('button', { name: 'Wyślij' });
    expect(send).toHaveProperty('disabled', true);
    fireEvent.change(field, { target: { value: '  Co z terminem?  ' } });
    fireEvent.keyDown(field, { key: 'Enter', shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.click(send);
    expect(onSend).toHaveBeenCalledWith('Co z terminem?');
    expect(field.value).toBe('');
    fireEvent.change(field, { target: { value: 'Drugie' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onSend).toHaveBeenLastCalledWith('Drugie');
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onSend).toHaveBeenCalledTimes(2);
  });

  it('does not send while busy and offers to stop', () => {
    const onStop = vi.fn();
    const onSend = vi.fn();
    render(<AssistantPanel messages={messages} labels={labels} busy onStop={onStop} onSend={onSend} />);
    const field = screen.getByRole('textbox');
    fireEvent.change(field, { target: { value: 'Pytanie' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Zatrzymaj' }));
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('keeps the send button disabled while busy without a stop handler', () => {
    render(<AssistantPanel messages={messages} labels={labels} busy onSend={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Wyślij' })).toHaveProperty('disabled', true);
  });

  it('shows a failed request as an alert with retry and a close button', () => {
    const onRetry = vi.fn();
    const onClose = vi.fn();
    render(
      <AssistantPanel
        messages={messages}
        labels={labels}
        error="Nie udało się."
        onRetry={onRetry}
        onClose={onClose}
        closeLabel="Zamknij panel"
        onSend={() => undefined}
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain('Nie udało się.');
    fireEvent.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Zamknij panel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('omits retry without a handler and the close button without a label', () => {
    render(
      <AssistantPanel
        messages={[]}
        labels={labels}
        error="Błąd"
        onClose={() => undefined}
        onSend={() => undefined}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Spróbuj ponownie' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Zamknij/ })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
