// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/external-message-view.test.tsx
// Responsibility:   Implements external-message-view.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { UnifiedEntry } from '@nexus-mail/client-core';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExternalDetail } from '../client/external-accounts';
import { messages } from '../i18n/messages';
import { ExternalMessageView } from './external-message-view';

const t = messages('pl');

const entry = (over: Record<string, unknown> = {}) =>
  ({ id: 'x1', account: 'gmail', from: 'ola@example.com', subject: 'Plan', receivedAt: '2026-10-01T08:30:00Z', ...over }) as unknown as UnifiedEntry;

const detail = (over: Partial<ExternalDetail> = {}) => ({ text: 'Treść wiadomości', attachments: [], ...over }) as unknown as ExternalDetail;

function show(over: { read?: () => Promise<ExternalDetail>; send?: () => Promise<void>; entry?: UnifiedEntry } = {}) {
  const read = vi.fn(over.read ?? (() => Promise.resolve(detail())));
  const send = vi.fn(over.send ?? (() => Promise.resolve()));
  const onBack = vi.fn();
  render(<ExternalMessageView t={t} entry={over.entry ?? entry()} read={read} send={send} onBack={onBack} />);
  return { read, send, onBack };
}

afterEach(cleanup);

describe('message of another provider', () => {
  it('shows the account, the sender and the time, and the text once it is loaded', async () => {
    show();
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByText('Treść wiadomości')).toBeTruthy();
    expect(screen.getByText(/gmail · ola@example.com · 2026-10-01 08:30/)).toBeTruthy();
    expect(screen.queryByText(t.loading)).toBeNull();
  });

  it('names a message without a subject, and the attachments it has', async () => {
    show({ entry: entry({ subject: '' }), read: () => Promise.resolve(detail({ attachments: [{ name: 'a.pdf' }, { name: 'b.png' }] as never })) });
    expect(screen.getByRole('article', { name: t.noSubject })).toBeTruthy();
    expect(await screen.findByText(new RegExp(`${t.attachment}: a.pdf, b.png`))).toBeTruthy();
  });

  it('says it could not be read', async () => {
    show({ read: () => Promise.reject(new Error('down')) });
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
    expect(screen.queryByText(t.loading)).toBeNull();
  });

  it('goes back', () => {
    const { onBack } = show();
    fireEvent.click(screen.getByRole('button', { name: t.unifiedBack }));
    expect(onBack).toHaveBeenCalled();
  });

  it('ignores a message that arrives or fails after the view was closed', async () => {
    let arrive: (value: ExternalDetail) => void = () => undefined;
    const first = render(
      <ExternalMessageView
        t={t}
        entry={entry()}
        read={() =>
          new Promise<ExternalDetail>((resolve) => {
            arrive = resolve;
          })
        }
        send={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    first.unmount();
    arrive(detail());
    let fail: (error: Error) => void = () => undefined;
    const second = render(
      <ExternalMessageView
        t={t}
        entry={entry()}
        read={() =>
          new Promise<ExternalDetail>((_resolve, reject) => {
            fail = reject;
          })
        }
        send={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    second.unmount();
    fail(new Error('late'));
    await Promise.resolve();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('reply from the same account', () => {
  const type = (text: string) => fireEvent.change(screen.getByLabelText(t.unifiedReply), { target: { value: text } });

  it('sends the trimmed reply and clears the field', async () => {
    const { send } = show();
    await screen.findByText('Treść wiadomości');
    type('  Dzięki!  ');
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    expect(await screen.findByText(t.unifiedReplySent)).toBeTruthy();
    expect(send).toHaveBeenCalledWith(expect.anything(), expect.anything(), 'Dzięki!');
    expect((screen.getByLabelText(t.unifiedReply) as HTMLTextAreaElement).value).toBe('');
  });

  it('says it could not be sent, and forgets that when the person types again', async () => {
    show({ send: () => Promise.reject(new Error('refused')) });
    await screen.findByText('Treść wiadomości');
    type('Dzięki!');
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.sendFailed);
    type('Dzięki!!');
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('sends nothing before the message is loaded or when the reply is empty', async () => {
    let arrive: (value: ExternalDetail) => void = () => undefined;
    const { send } = show({
      read: () =>
        new Promise<ExternalDetail>((resolve) => {
          arrive = resolve;
        }),
    });
    type('Szybka odpowiedź');
    fireEvent.submit(screen.getByLabelText(t.unifiedReply).closest('form')!);
    expect(send).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: t.send }) as HTMLButtonElement).disabled).toBe(true);
    arrive(detail());
    await screen.findByText('Treść wiadomości');
    type('   ');
    fireEvent.submit(screen.getByLabelText(t.unifiedReply).closest('form')!);
    expect(send).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
