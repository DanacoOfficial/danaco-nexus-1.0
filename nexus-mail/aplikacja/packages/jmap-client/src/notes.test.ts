import { describe, expect, it } from 'vitest';
import { JmapClient } from './client.js';
import { NotesApi } from './notes.js';
import { CAPABILITIES } from './types.js';

const SESSION = {
  capabilities: { [CAPABILITIES.core]: {}, [CAPABILITIES.mail]: {} },
  accounts: {},
  primaryAccounts: { [CAPABILITIES.mail]: 'a1' },
  username: 'jan@example.com',
  apiUrl: 'https://mail.example.com/jmap/',
  downloadUrl: '',
  uploadUrl: '',
  eventSourceUrl: '',
  state: 's1',
};

function api(methods: Record<string, (args: Record<string, unknown>) => Record<string, unknown>>) {
  const calls: [string, Record<string, unknown>][] = [];
  const fetchImpl = (input: RequestInfo | URL, init: RequestInit = {}) => {
    if (String(input).endsWith('/.well-known/jmap')) return Promise.resolve(Response.json(SESSION));
    const body = JSON.parse(init.body as string) as {
      methodCalls: [string, Record<string, unknown>, string][];
    };
    return Promise.resolve(
      Response.json({
        sessionState: 's1',
        methodResponses: body.methodCalls.map(([name, args, id]) => {
          calls.push([name, args]);
          return [name, methods[name]!(args), id];
        }),
      }),
    );
  };
  const client = new JmapClient({
    sessionUrl: 'https://mail.example.com/.well-known/jmap',
    fetch: fetchImpl as typeof fetch,
  });
  return { open: () => NotesApi.open(client), calls };
}

const stored = {
  id: 'n1',
  subject: 'Zakupy',
  receivedAt: '2026-09-30T10:00:00Z',
  preview: 'mleko',
  textBody: [{ partId: '1' }],
  bodyValues: { '1': { value: 'mleko, chleb' } },
};

describe('NotesApi', () => {
  it('uses the existing notes folder, lists, saves, edits and removes notes', async () => {
    const server = api({
      'Mailbox/get': () => ({
        list: [
          { id: 'x', name: 'Notes', parentId: 'p' },
          { id: 'm9', name: 'Notes', parentId: null },
        ],
      }),
      'Email/query': () => ({ ids: ['n1', 'n2'] }),
      'Email/get': () => ({
        list: [stored, { ...stored, id: 'n2', subject: null, textBody: [], bodyValues: {} }],
      }),
      'Email/set': (args) => (args['create'] ? { created: { note: { id: 'n3' } } } : { destroyed: ['n1'] }),
    });
    const notes = await server.open();
    expect(await notes.list()).toEqual([
      { id: 'n1', title: 'Zakupy', text: 'mleko, chleb', updatedAt: '2026-09-30T10:00:00Z' },
      { id: 'n2', title: '', text: 'mleko', updatedAt: '2026-09-30T10:00:00Z' },
    ]);
    expect(await notes.save('Plan', 'tekst')).toBe('n3');
    expect(await notes.save('Plan', 'nowy', 'n3')).toBe('n3');
    await notes.remove('n1');
    const sets = server.calls.filter(([name]) => name === 'Email/set').map(([, args]) => args);
    expect(sets[0]).toMatchObject({ create: { note: { mailboxIds: { m9: true }, subject: 'Plan' } } });
    // An edit creates the new version first and removes the old one in a call of its own.
    expect(sets[1]).toMatchObject({ create: { note: { subject: 'Plan' } } });
    expect(sets[1]?.['destroy']).toBeUndefined();
    expect(sets[2]).toMatchObject({ destroy: ['n3'] });
    expect(server.calls.filter(([name]) => name === 'Mailbox/get')).toHaveLength(1);
  });

  it('creates the notes folder and reports refusals', async () => {
    let refuse = false;
    const server = api({
      'Mailbox/get': () => ({ list: [] }),
      'Mailbox/set': () =>
        refuse ? { notCreated: { notes: { type: 'forbidden' } } } : { created: { notes: { id: 'm1' } } },
      'Email/set': () => ({
        notCreated: { note: { type: 'overQuota' } },
        notDestroyed: { n1: { type: 'notFound' } },
      }),
    });
    const notes = await server.open();
    expect(await notes.mailbox()).toBe('m1');
    await expect(notes.save('a', 'b')).rejects.toThrow('overQuota');
    await expect(notes.remove('n1')).rejects.toThrow('notFound');
    refuse = true;
    await expect((await server.open()).mailbox()).rejects.toThrow('forbidden');
    const bare = api({
      'Mailbox/get': () => ({ list: [] }),
      'Mailbox/set': () => ({}),
      'Email/set': () => ({ notDestroyed: { n1: { type: 'x', description: 'opis' } } }),
    });
    const empty = await bare.open();
    await expect(empty.mailbox()).rejects.toThrow('notes folder not created');
    await expect(empty.remove('n1')).rejects.toThrow('opis');
  });

  it('reports a note that was not saved without a reason', async () => {
    const server = api({
      'Mailbox/get': () => ({ list: [{ id: 'm1', name: 'Notes', parentId: null }] }),
      'Email/set': () => ({}),
    });
    await expect((await server.open()).save('a', 'b')).rejects.toThrow('note not saved');
  });
});
