import { describe, expect, it } from 'vitest';
import { memoryLedger } from './uploads.js';

describe('memoryLedger', () => {
  it('keeps the chunks stored for a file and forgets them on request', async () => {
    const ledger = memoryLedger();
    expect(await ledger.get('a')).toBeNull();
    await ledger.set('a', { chunkSize: 10, blobIds: ['b1'] });
    expect(await ledger.get('a')).toEqual({ chunkSize: 10, blobIds: ['b1'] });
    await ledger.delete('a');
    expect(await ledger.get('a')).toBeNull();
  });

  it('stores a copy, so a later change of the entry does not change what was kept', async () => {
    const ledger = memoryLedger();
    const entry = { chunkSize: 10, blobIds: ['b1'] };
    await ledger.set('a', entry);
    entry.blobIds.push('b2');
    expect(await ledger.get('a')).toEqual({ chunkSize: 10, blobIds: ['b1'] });
  });
});
