import { describe, expect, it, vi } from 'vitest';
import { routeIncoming } from './incoming-router.js';

describe('routeIncoming', () => {
  it('sends each kind to its handler', async () => {
    const handlers = { mailto: vi.fn(), authCallback: vi.fn(), file: vi.fn() };
    await routeIncoming({ kind: 'mailto', url: 'mailto:a@x.pl' }, handlers);
    await routeIncoming(
      { kind: 'authCallback', url: 'pl.danaco-core.nexus-mail://callback?code=1' },
      handlers,
    );
    await routeIncoming({ kind: 'file', path: '/tmp/a.eml', extension: 'eml' }, handlers);
    expect(handlers.mailto).toHaveBeenCalledWith('mailto:a@x.pl');
    expect(handlers.authCallback).toHaveBeenCalledWith('pl.danaco-core.nexus-mail://callback?code=1');
    expect(handlers.file).toHaveBeenCalledWith('/tmp/a.eml', 'eml');
  });
});
