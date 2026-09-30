import { describe, expect, it } from 'vitest';
import { email, FakeMailAccount, mailbox } from './test-support/fake-mail';
import { unifiedInbox } from './unified-inbox';

function account(id: string, messages: ReturnType<typeof email>[]) {
  const fake = new FakeMailAccount();
  Object.assign(fake, { accountId: id });
  fake.add(...messages);
  return fake;
}

describe('unifiedInbox', () => {
  it('merges the inboxes of several accounts by arrival and keeps going past failures', async () => {
    const own = account('a1', [
      email('o1', 'inbox', { receivedAt: '2026-09-30T08:00:00Z' }),
      email('o2', 'archive', { receivedAt: '2026-09-30T11:00:00Z' }),
    ]);
    const shared = account('b1', [email('s1', 'inbox', { receivedAt: '2026-09-30T09:00:00Z' })]);
    const broken = account('c1', []);
    broken.offline = true;
    const noInbox = account('d1', []);
    noInbox.mailboxList = [mailbox('x', null, 'Inne')];

    const result = await unifiedInbox([
      { api: own as never, name: 'jan@example.com' },
      { api: shared as never, name: 'biuro@example.com' },
      { api: broken as never, name: 'zepsute@example.com' },
      { api: noInbox as never, name: 'bez@example.com' },
    ]);
    expect(result.entries.map((entry) => `${entry.account}:${entry.email.id}`)).toEqual([
      'biuro@example.com:s1',
      'jan@example.com:o1',
    ]);
    expect(result.entries[0]?.accountId).toBe('b1');
    expect(result.failed).toEqual(['zepsute@example.com']);

    const limited = await unifiedInbox(
      [
        { api: own as never, name: 'jan' },
        { api: shared as never, name: 'biuro' },
      ],
      1,
    );
    expect(limited.entries).toHaveLength(1);
  });
});
