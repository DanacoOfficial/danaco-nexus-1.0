import type { MailApi } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { openMessage, plainText } from './reader';

const email = {
  id: 'e1',
  from: [{ name: 'Anna', email: 'anna@example.com' }],
  to: [{ name: null, email: 'jan@example.com' }],
  subject: 'Spotkanie',
  receivedAt: '2026-09-30T08:00:00Z',
  preview: 'Jutro',
  keywords: {},
  textBody: [{ partId: '1' }, { partId: '2' }],
  bodyValues: { '1': { value: 'Jutro o 10.' }, '2': { value: 'Pozdrawiam' } },
};

function api(list: unknown[]) {
  const updateEmails = vi.fn().mockResolvedValue({});
  return {
    api: { emails: vi.fn().mockResolvedValue({ list }), updateEmails } as unknown as MailApi,
    updateEmails,
  };
}

describe('plainText', () => {
  it('joins the text parts', () => {
    expect(plainText(email as never)).toBe('Jutro o 10.\nPozdrawiam');
  });

  it('falls back to the preview when the message has no text part', () => {
    expect(
      plainText({
        textBody: [{ partId: null }, { partId: '9' }],
        bodyValues: {},
        preview: 'Podgląd',
      } as never),
    ).toBe('Podgląd');
  });
});

describe('openMessage', () => {
  it('opens an unread message and marks it read', async () => {
    const { api: mail, updateEmails } = api([email]);
    expect(await openMessage(mail, 'e1')).toEqual({
      id: 'e1',
      from: 'Anna <anna@example.com>',
      to: 'jan@example.com',
      subject: 'Spotkanie',
      receivedAt: '2026-09-30T08:00:00Z',
      text: 'Jutro o 10.\nPozdrawiam',
    });
    expect(updateEmails).toHaveBeenCalledWith({ e1: { 'keywords/$seen': true } });
  });

  it('leaves a read message alone and tolerates missing headers', async () => {
    const { api: mail, updateEmails } = api([
      { ...email, keywords: { $seen: true }, from: null, to: null, subject: null },
    ]);
    expect(await openMessage(mail, 'e1')).toMatchObject({ from: '', to: '', subject: '' });
    expect(updateEmails).not.toHaveBeenCalled();
  });

  it('is null for a message that no longer exists', async () => {
    expect(await openMessage(api([]).api, 'gone')).toBeNull();
  });
});
