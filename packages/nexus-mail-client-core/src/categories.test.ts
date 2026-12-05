// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/categories.test.ts
// Responsibility:   Implements categories.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Category } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { addCategory, recolorCategory, removeCategory, renameCategory, saveCategories } from './categories.js';

const work: Category = { id: 'praca', name: 'Praca', color: 'blue' };

describe('categories', () => {
  it('adds a category with an id the keyword allows, and ignores a blank name', () => {
    const list = addCategory([work], '  Żółty dom ', 'yellow');
    expect(list).toHaveLength(2);
    expect(list[1]).toEqual({ id: 'zoltydom', name: 'Żółty dom', color: 'yellow' });
    expect(addCategory([work], '   ', 'red')).toEqual([work]);
  });

  it('keeps ids unique when two names fold to the same id', () => {
    const list = addCategory([work], 'PRACA', 'red');
    expect(list.map((category) => category.id)).toEqual(['praca', 'praca2']);
  });

  it('renames, recolours and removes without touching the others', () => {
    const other: Category = { id: 'dom', name: 'Dom', color: 'green' };
    expect(renameCategory([work, other], 'dom', 'Rodzina')[1]?.name).toBe('Rodzina');
    expect(renameCategory([work], 'praca', ' ')[0]?.name).toBe('Praca');
    expect(recolorCategory([work, other], 'praca', 'red')[0]?.color).toBe('red');
    expect(removeCategory([work, other], 'praca')).toEqual([other]);
  });

  it('saves on top of the stored settings and returns what the server holds', async () => {
    const update = vi.fn().mockResolvedValue({ categories: [work] });
    expect(await saveCategories({ update }, [work])).toEqual([work]);
    expect(update).toHaveBeenCalledWith({ categories: [work] });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
