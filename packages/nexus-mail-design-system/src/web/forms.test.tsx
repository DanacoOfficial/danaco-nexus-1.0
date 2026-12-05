// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/forms.test.tsx
// Responsibility:   Implements forms.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, IconButton } from './button.js';
import { Field, fieldControlProps } from './field.js';
import { Input, Textarea } from './input.js';
import { Select } from './select.js';

afterEach(cleanup);

describe('Button', () => {
  it('is a non-submitting button with variant and size classes', () => {
    render(
      <Button variant="primary" size="lg">
        Wyślij
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Wyślij' });
    expect(button).toHaveProperty('type', 'button');
    expect(button.className).toContain('nm-button-primary');
    expect(button.className).toContain('nm-button-lg');
  });

  it('calls onClick and forwards the ref', () => {
    const onClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    render(
      <Button ref={ref} onClick={onClick}>
        Zapisz
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(ref.current).toBe(screen.getByRole('button'));
  });

  it('ignores clicks and keeps focusability while loading', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Wysyłanie
      </Button>,
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button).toHaveProperty('disabled', false);
  });

  it('renders the icon before the label', () => {
    render(<Button icon={<i data-testid="icon" />}>Nowa</Button>);
    expect(screen.getByTestId('icon').parentElement?.getAttribute('aria-hidden')).toBe('true');
  });

  it('IconButton exposes its label as name and tooltip', () => {
    render(<IconButton label="Usuń">x</IconButton>);
    const button = screen.getByRole('button', { name: 'Usuń' });
    expect(button.getAttribute('title')).toBe('Usuń');
    expect(button.className).toContain('nm-button-square');
  });
});

describe('Field', () => {
  it('builds aria attributes only for the messages that exist', () => {
    expect(fieldControlProps('f', {})).toEqual({ id: 'f' });
    expect(fieldControlProps('f', { hint: 'h' })).toEqual({ id: 'f', 'aria-describedby': 'f-hint' });
    expect(fieldControlProps('f', { hint: 'h', error: 'e' })).toEqual({
      id: 'f',
      'aria-describedby': 'f-hint f-error',
      'aria-invalid': true,
    });
  });

  it('marks required fields visually only', () => {
    render(
      <Field id="x" label="Imię" required>
        <input id="x" />
      </Field>,
    );
    expect(screen.getByLabelText(/Imię/)).toBeTruthy();
    expect(document.querySelector('.nm-field-required')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('hidden labels', () => {
  it('keeps the label for assistive technology on every kind of field', () => {
    render(
      <>
        <Input label="Szukaj" labelHidden />
        <Textarea label="Treść" labelHidden />
        <Select label="Rola" labelHidden options={[{ value: 'a', label: 'A' }]} />
      </>,
    );
    for (const name of ['Szukaj', 'Treść', 'Rola']) {
      expect(screen.getByLabelText(name)).toBeTruthy();
      expect(document.querySelector(`label.nm-sr-only`)).toBeTruthy();
    }
    expect(document.querySelectorAll('label.nm-sr-only')).toHaveLength(3);
  });

  it('shows the label unless it is hidden', () => {
    render(<Input label="Imię" />);
    expect(document.querySelector('label.nm-sr-only')).toBeNull();
  });
});

describe('Input and Textarea', () => {
  it('labels the control and links hint and error', () => {
    render(<Input label="E-mail" hint="Podpowiedź" error="Błąd" />);
    const input = screen.getByLabelText('E-mail');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(`${input.id}-hint ${input.id}-error`);
    expect(screen.getByText('Błąd').id).toBe(`${input.id}-error`);
  });

  it('uses the given id and has no description without messages', () => {
    render(<Input label="Temat" id="subject" />);
    const input = screen.getByLabelText('Temat');
    expect(input.id).toBe('subject');
    expect(input.hasAttribute('aria-describedby')).toBe(false);
  });

  it('reports typed text', () => {
    const onChange = vi.fn();
    render(<Input label="Temat" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Temat'), { target: { value: 'Cześć' } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('Textarea defaults to three rows', () => {
    render(<Textarea label="Notatka" />);
    expect(screen.getByLabelText('Notatka')).toHaveProperty('rows', 3);
  });
});

describe('Select', () => {
  const options = [
    { value: 'a', label: 'Odebrane' },
    { value: 'b', label: 'Spam', disabled: true },
  ];

  it('renders options, an optional placeholder and the field messages', () => {
    render(<Select label="Folder" options={options} placeholder="Wybierz" error="Wymagane" />);
    const select = screen.getByLabelText('Folder') as HTMLSelectElement;
    expect([...select.options].map((option) => option.text)).toEqual(['Wybierz', 'Odebrane', 'Spam']);
    expect(select.options[2]?.disabled).toBe(true);
    expect(select.getAttribute('aria-invalid')).toBe('true');
  });

  it('has no placeholder option by default and reports changes', () => {
    const onChange = vi.fn();
    render(<Select label="Folder" options={options} onChange={onChange} />);
    const select = screen.getByLabelText('Folder') as HTMLSelectElement;
    expect(select.options).toHaveLength(2);
    fireEvent.change(select, { target: { value: 'a' } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
