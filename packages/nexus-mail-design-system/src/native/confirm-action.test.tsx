// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/confirm-action.test.tsx
// Responsibility:   Implements confirm-action.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmAction, type ConfirmActionProps } from './confirm-action.js';
import { createNativeTheme, ThemeProvider } from './theme.js';
import { fixtureTokens } from './test-support/tokens.js';

vi.mock('react-native', async () => await import('./test-support/react-native-stub.js'));

afterEach(() => {
  cleanup();
});

function renderAction(extra: Partial<ConfirmActionProps> = {}) {
  const onConfirm = vi.fn();
  render(
    <ThemeProvider theme={createNativeTheme('light', fixtureTokens('light'))}>
      <ConfirmAction
        label="Usuń regułę"
        title="Usunąć regułę?"
        confirmLabel="Usuń"
        cancelLabel="Anuluj"
        closeLabel="Zamknij"
        onConfirm={onConfirm}
        {...extra}
      />
    </ThemeProvider>,
  );
  return onConfirm;
}

describe('ConfirmAction on the phone', () => {
  it('asks first: the window opens only after the button is pressed', () => {
    renderAction();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Usuń regułę' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Usunąć regułę?')).toBeTruthy();
  });

  it('names what is affected and what happens', () => {
    renderAction({ description: 'Nie można tego cofnąć.', target: 'Newsletter' });
    fireEvent.click(screen.getByRole('button', { name: 'Usuń regułę' }));
    expect(screen.getByText('Nie można tego cofnąć.')).toBeTruthy();
    expect(screen.getByText('Newsletter')).toBeTruthy();
  });

  it('shows neither description nor target when none is given', () => {
    renderAction();
    fireEvent.click(screen.getByRole('button', { name: 'Usuń regułę' }));
    expect(screen.queryByText('Nie można tego cofnąć.')).toBeNull();
    expect(screen.queryByText('Newsletter')).toBeNull();
  });

  it('carries the action out and closes the window when confirmed', () => {
    const onConfirm = renderAction();
    fireEvent.click(screen.getByRole('button', { name: 'Usuń regułę' }));
    fireEvent.click(screen.getByRole('button', { name: 'Usuń' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each(['Anuluj', 'Zamknij'])('leaves things as they were when %s is pressed', (name) => {
    const onConfirm = renderAction();
    fireEvent.click(screen.getByRole('button', { name: 'Usuń regułę' }));
    fireEvent.click(screen.getAllByRole('button', { name })[0] as HTMLElement);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('can be disabled and given its own accessible name', () => {
    renderAction({ disabled: true, accessibilityLabel: 'Usuń regułę Newsletter' });
    const button = screen.getByRole('button', { name: 'Usuń regułę Newsletter' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
