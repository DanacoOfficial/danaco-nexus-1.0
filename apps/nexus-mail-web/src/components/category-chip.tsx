// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/category-chip.tsx
// Responsibility:   Implements category-chip.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { CATEGORY_COLORS } from '@nexus-mail/domain';
import type { Category } from '@nexus-mail/jmap-client';

export function categoryColor(category: Pick<Category, 'color'>): string {
  const known: Readonly<Record<string, string | undefined>> = CATEGORY_COLORS;
  return known[category.color] ?? CATEGORY_COLORS.gray;
}

/** A category as a small outlined label; the colour is a mark, the name is what is read. */
export function CategoryChip({ category }: { category: Category }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-2 text-xs text-ink"
      style={{ borderColor: categoryColor(category) }}
    >
      <span
        aria-hidden="true"
        className="size-2 rounded-full"
        style={{ background: categoryColor(category) }}
      />
      {category.name}
    </span>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
