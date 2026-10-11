import { JmapNetworkError } from '@nexus-mail/jmap-client';
import { MemoryStore, SyncEngine } from '@nexus-mail/sync';
import { describe, expect, it } from 'vitest';
import { offlineBackend } from './offline-backend.js';

describe('offlineBackend', () => {
  it('fails every request as a missing network does', async () => {
    const backend = offlineBackend('a1');
    expect(backend.accountId).toBe('a1');
    const calls = [
      backend.mailboxes(),
      backend.mailboxChanges('s'),
      backend.emails(['e1']),
      backend.emailChanges('s'),
      backend.page({ limit: 10 }),
      backend.updateEmails({}),
      backend.destroyEmails(['e1']),
      backend.conversation(),
    ];
    for (const call of calls) await expect(call).rejects.toBeInstanceOf(JmapNetworkError);
  });

  it('keeps changes in the queue of the sync engine', async () => {
    const store = new MemoryStore();
    const engine = new SyncEngine(offlineBackend('a1'), store);
    await engine.updateEmail('e1', { 'keywords/$seen': true });
    expect(await engine.flush()).toMatchObject({ offline: true, sent: 0 });
    expect(await store.pending()).toHaveLength(1);
  });
});
