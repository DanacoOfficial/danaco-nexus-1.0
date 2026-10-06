import type { MailApi } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { recipients, send } from './compose';

const MAILBOXES = [
  { id: 'd', role: 'drafts' },
  { id: 's', role: 'sent' },
];

function api(identities: unknown[], mailboxes: unknown[] = MAILBOXES) {
  const saveDraft = vi.fn().mockResolvedValue('e1');
  const submit = vi.fn().mockResolvedValue('sub1');
  const mail = {
    identities: vi.fn().mockResolvedValue({ list: identities }),
    mailboxes: vi.fn().mockResolvedValue({ list: mailboxes }),
    saveDraft,
    submit,
  } as unknown as MailApi;
  return { mail, saveDraft, submit };
}

const IDENTITY = { id: 'i1', name: 'Jan', email: 'jan@example.com' };

describe('recipients', () => {
  it('splits the list and drops invalid entries', () => {
    expect(recipients(' anna@example.com; bad, ben@example.org ,')).toEqual([
      'anna@example.com',
      'ben@example.org',
    ]);
  });
});

describe('send', () => {
  it('saves a draft and submits it, moving it to Sent', async () => {
    const { mail, saveDraft, submit } = api([IDENTITY]);
    expect(await send(mail, { to: 'anna@example.com', subject: 'Cześć', text: 'Treść' })).toEqual({
      sent: true,
    });
    expect(saveDraft).toHaveBeenCalledWith(
      { identity: IDENTITY, to: [{ email: 'anna@example.com' }], subject: 'Cześć', textBody: 'Treść' },
      'd',
    );
    expect(submit).toHaveBeenCalledWith({
      emailId: 'e1',
      identityId: 'i1',
      draftsMailboxId: 'd',
      sentMailboxId: 's',
    });
  });

  it('refuses without a valid recipient', async () => {
    const { mail, saveDraft } = api([IDENTITY]);
    expect(await send(mail, { to: 'nobody', subject: '', text: '' })).toEqual({
      sent: false,
      reason: 'no-recipient',
    });
    expect(saveDraft).not.toHaveBeenCalled();
  });

  it('refuses without an identity or the Drafts and Sent mailboxes', async () => {
    expect(await send(api([]).mail, { to: 'a@example.com', subject: '', text: '' })).toEqual({
      sent: false,
      reason: 'no-identity',
    });
    expect(
      await send(api([IDENTITY], [{ id: 'd', role: 'drafts' }]).mail, {
        to: 'a@example.com',
        subject: '',
        text: '',
      }),
    ).toEqual({
      sent: false,
      reason: 'no-mailbox',
    });
  });
});
