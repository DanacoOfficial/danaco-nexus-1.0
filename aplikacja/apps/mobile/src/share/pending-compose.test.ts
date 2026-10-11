import { describe, expect, it } from 'vitest';
import { hand, take } from './pending-compose';

describe('pending compose', () => {
  it('hands the fields over once', () => {
    expect(take()).toBeNull();
    hand({ subject: 'Temat' }, [{ path: '/a', name: 'a', type: 't' }]);
    expect(take()).toEqual({ fields: { subject: 'Temat' }, files: [{ path: '/a', name: 'a', type: 't' }] });
    expect(take()).toBeNull();
  });

  it('defaults to no files', () => {
    hand({ to: 'a@x.pl' });
    expect(take()?.files).toEqual([]);
  });
});
