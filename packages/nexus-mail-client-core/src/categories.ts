// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/categories.ts
// Responsibility:   Implements categories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { newCategoryId } from '@nexus-mail/domain';
import type { Category, SettingsApi } from '@nexus-mail/jmap-client';

/** Categories (coloured labels) of the person, stored in the account settings so every client shows the same. */

/** The list with a new category; a blank name changes nothing. */
export function addCategory(list: readonly Category[], name: string, color: string): Category[] {
  const trimmed = name.trim();
  if (trimmed === '') return [...list];
  return [...list, { id: newCategoryId(trimmed, list), name: trimmed, color }];
}

export function renameCategory(list: readonly Category[], id: string, name: string): Category[] {
  const trimmed = name.trim();
  if (trimmed === '') return [...list];
  return list.map((category) => (category.id === id ? { ...category, name: trimmed } : category));
}

export function recolorCategory(list: readonly Category[], id: string, color: string): Category[] {
  return list.map((category) => (category.id === id ? { ...category, color } : category));
}

export function removeCategory(list: readonly Category[], id: string): Category[] {
  return list.filter((category) => category.id !== id);
}

/** Saves the list on top of the latest stored settings; returns what the server now holds. */
export async function saveCategories(
  settings: Pick<SettingsApi, 'update'>,
  list: readonly Category[],
): Promise<Category[]> {
  return (await settings.update({ categories: [...list] })).categories;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
