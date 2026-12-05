// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/internal.test.tsx
// Responsibility:   Implements internal.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cx, focusableWithin, nextRovingIndex } from './internal.js';
import { useRovingFocus } from './roving-focus.js';

afterEach(cleanup);

describe('cx', () => {
  it('joins the truthy parts', () => {
    expect(cx('a', false, null, undefined, 'b')).toBe('a b');
  });
});

describe('nextRovingIndex', () => {
  it('wraps around in both directions', () => {
    expect(nextRovingIndex('ArrowRight', 2, 3, 'horizontal')).toBe(0);
    expect(nextRovingIndex('ArrowLeft', 0, 3, 'horizontal')).toBe(2);
  });

  it('honours the orientation', () => {
    expect(nextRovingIndex('ArrowDown', 0, 3, 'horizontal')).toBeNull();
    expect(nextRovingIndex('ArrowDown', 0, 3, 'vertical')).toBe(1);
    expect(nextRovingIndex('ArrowUp', 0, 3, 'vertical')).toBe(2);
    expect(nextRovingIndex('ArrowRight', 0, 3, 'vertical')).toBeNull();
    expect(nextRovingIndex('ArrowDown', 0, 3, 'both')).toBe(1);
    expect(nextRovingIndex('ArrowLeft', 1, 3, 'both')).toBe(0);
  });

  it('jumps to the edges and ignores other keys and empty groups', () => {
    expect(nextRovingIndex('Home', 2, 3, 'horizontal')).toBe(0);
    expect(nextRovingIndex('End', 0, 3, 'horizontal')).toBe(2);
    expect(nextRovingIndex('a', 0, 3, 'horizontal')).toBeNull();
    expect(nextRovingIndex('ArrowRight', 0, 0, 'horizontal')).toBeNull();
  });
});

describe('focusableWithin', () => {
  it('lists enabled, visible tab stops in document order', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<button id="a">A</button><button disabled>B</button><input type="hidden"><a href="#x" id="c">C</a><span tabindex="-1">D</span><button hidden>E</button><button aria-hidden="true">F</button>';
    expect(focusableWithin(container).map((element) => element.id)).toEqual(['a', 'c']);
  });
});

function Group({ active }: { active?: number }) {
  const container = useRef<HTMLDivElement>(null);
  const roving = useRovingFocus(container, '[data-item]', 'horizontal', active ?? null);
  return (
    <div
      ref={container}
      role="group"
      aria-label="grupa"
      onKeyDown={roving.onKeyDown}
      onFocus={roving.onFocus}
    >
      <button data-item="">jeden</button>
      <button data-item="">dwa</button>
      <button data-item="" disabled>
        trzy
      </button>
      <button data-item="">cztery</button>
    </div>
  );
}

describe('useRovingFocus', () => {
  it('leaves one tab stop and moves it with the arrow keys', () => {
    render(<Group />);
    const [one, two, four] = [screen.getByText('jeden'), screen.getByText('dwa'), screen.getByText('cztery')];
    expect([one.tabIndex, two.tabIndex, four.tabIndex]).toEqual([0, -1, -1]);
    one.focus();
    fireEvent.keyDown(one, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(two);
    expect(two.tabIndex).toBe(0);
    expect(one.tabIndex).toBe(-1);
    fireEvent.keyDown(two, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(four);
    fireEvent.keyDown(four, { key: 'Home' });
    expect(document.activeElement).toBe(one);
  });

  it('starts at the requested item and ignores keys outside the group', () => {
    render(<Group active={1} />);
    expect(screen.getByText('dwa').tabIndex).toBe(0);
    const group = screen.getByRole('group');
    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(document.activeElement).not.toBe(screen.getByText('cztery'));
    screen.getByText('dwa').focus();
    fireEvent.keyDown(screen.getByText('dwa'), { key: 'x' });
    expect(document.activeElement).toBe(screen.getByText('dwa'));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
