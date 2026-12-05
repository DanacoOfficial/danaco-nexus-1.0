// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/confirm-action.test.tsx
// Responsibility:   Implements confirm-action.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmAction } from './confirm-action.js';

afterEach(cleanup);

function renderAction(onConfirm = vi.fn(), extra: { disabled?: boolean } = {}) {
  render(
    <ConfirmAction
      label="Usuń grupę"
      accessibleName="Usuń grupę rodzina@firma.pl"
      title="Usunąć grupę rodzina@firma.pl?"
      description="Tej operacji nie można cofnąć."
      target="rodzina@firma.pl"
      confirmLabel="Usuń grupę"
      cancelLabel="Anuluj"
      closeLabel="Zamknij"
      onConfirm={onConfirm}
      {...extra}
    />,
  );
  return onConfirm;
}

const opener = () => screen.getByRole('button', { name: 'Usuń grupę rodzina@firma.pl' });

describe('ConfirmAction', () => {
  it('does nothing until the person confirms', () => {
    const onConfirm = renderAction();
    fireEvent.click(opener());
    expect(screen.getByRole('dialog', { name: 'Usunąć grupę rodzina@firma.pl?' })).toBeTruthy();
    expect(screen.getByText('rodzina@firma.pl', { selector: '.nm-confirm-target' })).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('runs the action once from the button that names it and closes the window', async () => {
    const onConfirm = renderAction();
    fireEvent.click(opener());
    const dialog = screen.getByRole('dialog');
    fireEvent.click(dialog.querySelector('.nm-dialog-footer .nm-button-danger') as HTMLElement);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('cancels with the cancel button and returns focus to the opening button', async () => {
    const onConfirm = renderAction();
    fireEvent.click(opener());
    fireEvent.click(screen.getByRole('button', { name: 'Anuluj' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(document.activeElement).toBe(opener());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('cancels with Escape', () => {
    const onConfirm = renderAction();
    fireEvent.click(opener());
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('can be disabled', () => {
    renderAction(vi.fn(), { disabled: true });
    expect((opener() as HTMLButtonElement).disabled).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
