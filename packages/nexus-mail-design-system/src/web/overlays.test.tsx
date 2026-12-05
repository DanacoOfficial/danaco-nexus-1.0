// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/overlays.test.tsx
// Responsibility:   Implements overlays.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog, Sheet } from './dialog.js';
import { defaultToastDuration, ToastProvider, useToast } from './toast.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function Harness({ initial = false, dismissOnBackdrop }: { initial?: boolean; dismissOnBackdrop?: boolean }) {
  const [open, setOpen] = useState(initial);
  return (
    <div>
      <button
        onClick={() => {
          setOpen(true);
        }}
      >
        otwórz
      </button>
      <Dialog
        open={open}
        title="Potwierdzenie"
        description="Opis"
        closeLabel="Zamknij"
        {...(dismissOnBackdrop === undefined ? {} : { dismissOnBackdrop })}
        onClose={() => {
          setOpen(false);
        }}
        footer={<button>Usuń</button>}
      >
        <input aria-label="pole" />
      </Dialog>
    </div>
  );
}

describe('Dialog', () => {
  it('renders nothing while closed', () => {
    render(<Harness />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is a labelled, described modal dialog', () => {
    render(<Harness initial />);
    const dialog = screen.getByRole('dialog', { name: 'Potwierdzenie' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
  });

  it('moves focus to the first control and restores it on close', () => {
    render(<Harness />);
    const opener = screen.getByText('otwórz');
    opener.focus();
    fireEvent.click(opener);
    expect(document.activeElement).toBe(screen.getByLabelText('pole'));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('keeps Tab inside the panel', () => {
    render(<Harness initial />);
    const close = screen.getByLabelText('Zamknij');
    const last = screen.getByText('Usuń');
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it('wraps focus from the panel itself and ignores other keys', () => {
    render(<Harness initial />);
    const panel = screen.getByRole('dialog');
    panel.focus();
    fireEvent.keyDown(panel, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(screen.getByText('Usuń'));
    fireEvent.keyDown(panel, { key: 'a' });
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('makes the rest of the page inert and locks scrolling while open', () => {
    render(<Harness initial />);
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.querySelectorAll('[inert]').length).toBeGreaterThan(0);
    cleanup();
    expect(document.body.style.overflow).toBe('');
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('closes on a backdrop press unless disabled', () => {
    const { unmount } = render(<Harness initial />);
    fireEvent.mouseDown(document.querySelector('.nm-dialog-backdrop') as Element);
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    render(<Harness initial dismissOnBackdrop={false} />);
    fireEvent.mouseDown(document.querySelector('.nm-dialog-backdrop') as Element);
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('closes with the close button', () => {
    render(<Harness initial />);
    fireEvent.click(screen.getByLabelText('Zamknij'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('focuses the requested element and mounts in a custom container', () => {
    const container = document.createElement('div');
    document.body.append(container);
    const ref = { current: null as HTMLElement | null };
    render(
      <Dialog
        open
        title="T"
        closeLabel="x"
        onClose={() => undefined}
        container={container}
        initialFocus={ref}
      >
        <button
          ref={(node) => {
            ref.current = node;
          }}
        >
          cel
        </button>
      </Dialog>,
    );
    expect(container.querySelector('[role=dialog]')).not.toBeNull();
    expect(document.activeElement).toBe(screen.getByText('cel'));
    container.remove();
  });

  it('focuses the panel when it has no controls besides the close button', () => {
    render(
      <Dialog open title="T" closeLabel="x" onClose={() => undefined}>
        tekst
      </Dialog>,
    );
    expect(document.activeElement).toBe(screen.getByRole('dialog'));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab' });
    expect(document.activeElement).toBeTruthy();
  });

  it('Sheet places the panel on the requested edge', () => {
    render(
      <Sheet open title="Panel" closeLabel="x" side="bottom" onClose={() => undefined}>
        tekst
      </Sheet>,
    );
    expect(document.querySelector('.nm-dialog-bottom')).not.toBeNull();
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

function renderToasts(options: Parameters<ReturnType<typeof useToast>['show']>[0], limit?: number) {
  return render(
    <ToastProvider
      regionLabel="Powiadomienia"
      dismissLabel="Zamknij powiadomienie"
      {...(limit === undefined ? {} : { limit })}
    >
      <Trigger options={options} />
    </ToastProvider>,
  );
}

describe('Toast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('shows a polite status and closes itself after the default duration', () => {
    renderToasts({ title: 'Zapisano' });
    fireEvent.click(screen.getByText('pokaż'));
    expect(screen.getByRole('status').textContent).toContain('Zapisano');
    act(() => {
      vi.advanceTimersByTime(5900);
    });
    expect(screen.queryByRole('status')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('announces errors as alerts and describes them', () => {
    renderToasts({ title: 'Błąd', description: 'Spróbuj ponownie', tone: 'danger' });
    fireEvent.click(screen.getByText('pokaż'));
    expect(screen.getByRole('alert').textContent).toContain('Spróbuj ponownie');
  });

  it('pauses while hovered or focused', () => {
    renderToasts({ title: 'Zapisano', durationMs: 1000 });
    fireEvent.click(screen.getByText('pokaż'));
    const toast = screen.getByRole('status');
    fireEvent.mouseEnter(toast);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByRole('status')).not.toBeNull();
    fireEvent.mouseLeave(toast);
    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('pauses on focus and resumes on blur', () => {
    renderToasts({ title: 'Zapisano', durationMs: 1000 });
    fireEvent.click(screen.getByText('pokaż'));
    fireEvent.focus(screen.getByRole('status'));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.queryByRole('status')).not.toBeNull();
    fireEvent.blur(screen.getByRole('status'));
    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('stays until dismissed when the duration is null', () => {
    renderToasts({ title: 'Ważne', durationMs: null });
    fireEvent.click(screen.getByText('pokaż'));
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    fireEvent.click(screen.getByLabelText('Zamknij powiadomienie'));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('runs the action once and closes', () => {
    const onAction = vi.fn();
    renderToasts({ title: 'Przeniesiono', action: { label: 'Cofnij', onAction } });
    fireEvent.click(screen.getByText('pokaż'));
    fireEvent.click(screen.getByText('Cofnij'));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('keeps only the newest toasts up to the limit', () => {
    renderToasts({ title: 'Wiadomość', durationMs: null }, 2);
    for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByText('pokaż'));
    expect(screen.getAllByRole('status')).toHaveLength(2);
  });

  it('needs a provider and picks longer durations for actions and errors', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Trigger options={{ title: 'x' }} />)).toThrow(
      'useToast must be used inside <ToastProvider>',
    );
    error.mockRestore();
    expect(defaultToastDuration({ title: 'a' })).toBe(6000);
    expect(defaultToastDuration({ title: 'a', tone: 'danger' })).toBe(10_000);
    expect(defaultToastDuration({ title: 'a', action: { label: 'x', onAction: () => undefined } })).toBe(
      10_000,
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
