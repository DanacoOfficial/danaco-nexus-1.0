// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { UnifiedPanel } from './unified-panel';

const t = messages('pl');
const entry = (accountId: string, id: string, subject: string | null) => ({
  accountId,
  account: `${accountId}@example.com`,
  email: {
    id,
    subject,
    receivedAt: '2026-09-30T08:00:00Z',
    from: [{ name: 'Anna', email: 'anna@example.com' }],
  } as never,
});

afterEach(cleanup);

describe('UnifiedPanel', () => {
  it('lists messages of every account, reports unavailable ones and opens an account', async () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    render(
      <UnifiedPanel
        t={t}
        load={() =>
          Promise.resolve({
            entries: [entry('a', '1', 'Plan'), entry('b', '2', null)],
            failed: ['c@example.com'],
          })
        }
        onOpenAccount={onOpen}
        onClose={onClose}
      />,
    );
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByText('Plan')).toBeTruthy();
    expect(screen.getByText(t.noSubject)).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('c@example.com');
    fireEvent.click(screen.getByText(t.noSubject));
    expect(onOpen).toHaveBeenCalledWith('b');
    fireEvent.click(screen.getByText(t.close));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows an empty list and a load failure', async () => {
    const view = render(
      <UnifiedPanel
        t={t}
        load={() => Promise.resolve({ entries: [], failed: [] })}
        onOpenAccount={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(await screen.findByText(t.empty)).toBeTruthy();
    view.unmount();
    render(
      <UnifiedPanel
        t={t}
        load={() => Promise.reject(new Error('x'))}
        onOpenAccount={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
  });
});
