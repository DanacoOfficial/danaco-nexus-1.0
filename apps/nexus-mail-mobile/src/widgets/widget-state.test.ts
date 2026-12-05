// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/widgets/widget-state.test.ts
// Responsibility:   Implements widget-state.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { readWidgetState, type WidgetState, writeWidgetState } from './widget-state';

const fallback: WidgetState = { unread: 0, labels: { unread: 'Nieprzeczytane', compose: 'Napisz' } };
const memory = (initial?: string) => {
  const values = new Map<string, string>(initial === undefined ? [] : [['widget.state', initial]]);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
};

describe('widget state', () => {
  it('uses the fallback before the app wrote anything or when the record is broken', () => {
    expect(readWidgetState(memory(), fallback)).toBe(fallback);
    expect(readWidgetState(memory('{zle'), fallback)).toBe(fallback);
    expect(
      readWidgetState(
        {
          getItem: () => {
            throw new Error('x');
          },
          setItem: () => undefined,
        },
        fallback,
      ),
    ).toBe(fallback);
  });

  it('round-trips the count and the wording', () => {
    const storage = memory();
    writeWidgetState(storage, { unread: 7, labels: { unread: 'Unread', compose: 'Write' } });
    expect(readWidgetState(storage, fallback)).toEqual({
      unread: 7,
      labels: { unread: 'Unread', compose: 'Write' },
    });
  });

  it('repairs a count that is not a count and missing labels', () => {
    expect(readWidgetState(memory('{"unread":-3}'), fallback)).toEqual({
      unread: 0,
      labels: fallback.labels,
    });
    expect(readWidgetState(memory('{"unread":"x"}'), fallback).unread).toBe(0);
    expect(readWidgetState(memory('{"unread":2.7}'), fallback).unread).toBe(2);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
