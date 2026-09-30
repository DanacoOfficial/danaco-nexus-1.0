// @vitest-environment jsdom
import type { VacationResponse } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { fromLocalInput, toLocalInput, VacationPanel } from './vacation-panel';

const t = messages('pl');

afterEach(cleanup);

describe('automatic reply', () => {
  it('converts between UTC dates and local date-time inputs', () => {
    expect(toLocalInput(null)).toBe('');
    expect(fromLocalInput('')).toBeNull();
    const local = toLocalInput('2026-10-01T08:00:00Z');
    expect(fromLocalInput(local)).toBe('2026-10-01T08:00:00Z');
  });

  it('edits and saves the reply, reporting failures', async () => {
    const setVacation = vi.fn<(patch: Partial<VacationResponse>) => Promise<void>>(() => Promise.resolve());
    const api = { vacation: () => Promise.resolve(undefined), setVacation };
    const onClose = vi.fn();
    render(<VacationPanel t={t} api={api} onClose={onClose} />);
    fireEvent.click(await screen.findByLabelText(t.vacationOn));
    fireEvent.change(screen.getByLabelText(t.vacationFrom), { target: { value: '2026-10-01T09:00' } });
    fireEvent.change(screen.getByLabelText(t.vacationTo), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(t.subject), { target: { value: 'Urlop' } });
    fireEvent.change(screen.getByLabelText(t.vacationText), { target: { value: 'Wracam 10 października.' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saved)).toBeTruthy();
    expect(setVacation.mock.calls[0]?.[0]).toMatchObject({
      isEnabled: true,
      fromDate: fromLocalInput('2026-10-01T09:00'),
      toDate: null,
      subject: 'Urlop',
      textBody: 'Wracam 10 października.',
    });
    fireEvent.change(screen.getByLabelText(t.subject), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(t.vacationText), { target: { value: '' } });
    setVacation.mockRejectedValueOnce(new Error('refused'));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saveFailed)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.close }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows the current reply of the account', async () => {
    const current: VacationResponse = {
      id: 'singleton',
      isEnabled: true,
      fromDate: null,
      toDate: '2026-10-10T00:00:00Z',
      subject: 'Poza biurem',
      textBody: 'Odpiszę po powrocie.',
      htmlBody: null,
    };
    render(
      <VacationPanel
        t={t}
        api={{ vacation: () => Promise.resolve(current), setVacation: vi.fn() }}
        onClose={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect((screen.getByLabelText(t.subject) as HTMLInputElement).value).toBe('Poza biurem');
    });
    expect((screen.getByLabelText(t.vacationOn) as HTMLInputElement).checked).toBe(true);
  });
});
