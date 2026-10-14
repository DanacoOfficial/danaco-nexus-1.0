import { describe, expect, it, vi } from 'vitest';
import { shellSecureStore, TOKENS_ENTRY } from './secure-store.js';

describe('shellSecureStore', () => {
  it('keeps every record in the one entry the shell allows', async () => {
    const shell = {
      secretGet: vi.fn(() => Promise.resolve('value')),
      secretSet: vi.fn(() => Promise.resolve()),
      secretDelete: vi.fn(() => Promise.resolve()),
    };
    const store = shellSecureStore(shell);
    expect(await store.getItemAsync('nexus-mail.tokens')).toBe('value');
    await store.setItemAsync('anything', 'v');
    await store.deleteItemAsync('anything');
    expect(shell.secretGet).toHaveBeenCalledWith(TOKENS_ENTRY);
    expect(shell.secretSet).toHaveBeenCalledWith(TOKENS_ENTRY, 'v');
    expect(shell.secretDelete).toHaveBeenCalledWith(TOKENS_ENTRY);
  });
});
