// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/react/use-load.test.tsx
// Responsibility:   Implements use-load.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { JmapRequestError } from '@nexus-mail/jmap-client';
import { afterEach, describe, expect, it } from 'vitest';
import { useLoad } from './use-load.js';

afterEach(cleanup);

describe('useLoad', () => {
  it('loads on mount and offers the data', async () => {
    const { result } = renderHook(() => useLoad(() => Promise.resolve(42), []));
    expect(result.current.status).toBe('loading');
    await waitFor(() => {
      expect(result.current).toMatchObject({ status: 'ready', data: 42 });
    });
  });

  it('describes a failure in words for the person', async () => {
    const { result } = renderHook(() =>
      useLoad(() => Promise.reject(new JmapRequestError(503, 'unavailable')), []),
    );
    await waitFor(() => {
      expect(result.current.status).toBe('failed');
    });
    expect(result.current).toMatchObject({ error: { key: 'errors.server', retry: true } });
  });

  it('loads again when the key changes or on request, and drops the answer of an older load', async () => {
    let calls = 0;
    const slow: ((value: string) => void)[] = [];
    const loader = (key: string) => () => {
      calls += 1;
      return key === 'slow'
        ? new Promise<string>((resolve) => {
            slow.push(resolve);
          })
        : Promise.resolve(key);
    };
    const { result, rerender } = renderHook(({ key }) => useLoad(loader(key), [key]), {
      initialProps: { key: 'slow' },
    });
    rerender({ key: 'fast' });
    await waitFor(() => {
      expect(result.current).toMatchObject({ status: 'ready', data: 'fast' });
    });
    await act(async () => {
      slow[0]?.('late');
      await Promise.resolve();
    });
    expect(result.current).toMatchObject({ data: 'fast' });
    act(() => {
      result.current.reload();
    });
    await waitFor(() => {
      expect(calls).toBe(3);
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
