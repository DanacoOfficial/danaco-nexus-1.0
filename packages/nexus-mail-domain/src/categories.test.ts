// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/categories.test.ts
// Responsibility:   Implements categories.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  categoriesOf,
  categoryIdFromKeyword,
  categoryKeyword,
  labelKeyword,
  newCategoryId,
} from './categories.js';

const categories = [
  { id: 'pilne', name: 'Pilne', color: 'red' },
  { id: 'dom', name: 'Dom i rodzina', color: 'green' },
];

describe('categories as keywords', () => {
  it('maps an id to a keyword and back', () => {
    expect(categoryKeyword('pilne')).toBe('$label-pilne');
    expect(categoryIdFromKeyword('$label-pilne')).toBe('pilne');
    expect(categoryIdFromKeyword('$seen')).toBeNull();
  });

  it('lists the categories of a message in the order they were defined', () => {
    expect(categoriesOf({ '$label-dom': true, '$label-pilne': true, $seen: true }, categories)).toEqual(
      categories,
    );
    expect(categoriesOf({ '$label-nieznana': true }, categories)).toEqual([]);
  });

  it('makes ASCII ids from names, unique among the existing ones', () => {
    expect(newCategoryId('Żółć i Łódź', [])).toBe('zolcilodz');
    expect(newCategoryId('Pilne', categories)).toBe('pilne2');
    expect(newCategoryId('Pilne', [...categories, { id: 'pilne2', name: 'x', color: 'gray' }])).toBe(
      'pilne3',
    );
    expect(newCategoryId('   ', [])).toBe('label');
    expect(newCategoryId('a'.repeat(40), [])).toHaveLength(20);
  });

  it('finds the keyword of a label search by name or id, in any case', () => {
    expect(labelKeyword('PILNE', categories)).toBe('$label-pilne');
    expect(labelKeyword('dom i rodzina', categories)).toBe('$label-dom');
    expect(labelKeyword('dom', categories)).toBe('$label-dom');
    expect(labelKeyword('brak', categories)).toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
